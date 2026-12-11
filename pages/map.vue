<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { Destination, PaginatedResponse } from '~/types/api'
const { api } = useApi()
const places = ref<Destination[]>([])
const selected = ref<Destination | null>(null)
const error = ref('')
const loading = ref(true)

// fallback [lat, lng] for destinations whose coordinates are null: town first, then province centre
const TOWNS: Record<string, [number, number]> = {
  Butuan: [8.95, 125.54], Cabadbaran: [9.12, 125.53], Bislig: [8.21, 126.32], Hinatuan: [8.37, 126.33], Cagwait: [8.99, 126.1],
  'General Luna': [9.79, 126.16], Dapa: [9.76, 126.05], 'Del Carmen': [9.86, 125.97], Surigao: [9.78, 125.49], Bayugan: [8.71, 125.75],
  Tandag: [9.08, 126.2], 'San Jose': [10.0, 125.57], Britania: [8.97, 126.22]
}
const PROVINCES: Record<string, [number, number]> = {
  'Agusan del Norte': [9.0, 125.5], 'Agusan del Sur': [8.5, 125.9], 'Surigao del Norte': [9.8, 125.6], 'Surigao del Sur': [8.9, 126.2], 'Dinagat Islands': [10.1, 125.6]
}
function point(d: Destination) {
  if (d.latitude != null && d.longitude != null) return { lat: d.latitude, lng: d.longitude, exact: true }
  const town = Object.keys(TOWNS).find(t => d.municipality.includes(t))
  const [lat, lng] = (town && TOWNS[town]) || PROVINCES[d.province] || [9.2, 125.9]
  return { lat, lng, exact: false }
}
const pins = computed(() => places.value.map((d, i) => {
  const p = point(d)
  const nudge = p.exact ? 0 : (i % 5) * 0.025 // keep estimated pins from stacking exactly
  return { d, ...p, left: `${((p.lng + nudge - 125) / 1.7) * 100}%`, top: `${((10.6 - p.lat - nudge) / 2.8) * 100}%` }
}))
const current = computed(() => pins.value.find(p => p.d.id === selected.value?.id))
const LABELS = [['Dinagat Islands', 27, 5], ['Surigao del Norte', 50, 22], ['Agusan del Norte', 6, 44], ['Surigao del Sur', 66, 62], ['Agusan del Sur', 28, 78]] as const

onMounted(async () => {
  try {
    const { data } = await api<PaginatedResponse<Destination>>('/destinations', { query: { limit: 100 } })
    places.value = await Promise.all(data.map(d => api<Destination>(`/destinations/${d.slug}`)))
    selected.value = places.value[0] ?? null
  } catch (e) { error.value = errorText(e) }
  loading.value = false
})
</script>

<template>
  <section class="mx-auto max-w-6xl space-y-4 px-4 py-10">
    <h1 class="text-3xl font-extrabold">Your Caraga compass</h1>
    <p v-if="error" role="alert" class="card">{{ error }}</p>
    <p v-else-if="loading" role="status">Loading map…</p>
    <template v-else>
      <p class="text-muted" aria-live="polite">{{ places.length }} destinations, {{ pins.length }} plotted. Schematic map; estimated pins use the town or province centre.</p>
      <div class="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div class="relative aspect-[4/5] max-h-[620px] w-full overflow-hidden rounded-3xl bg-soft" role="group" aria-label="Schematic map of Caraga Region">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" class="absolute inset-0 h-full w-full" aria-hidden="true">
            <ellipse cx="35" cy="14" rx="7" ry="10" fill="#bfe0da" />
            <path d="M33 24 62 20 90 30 78 42 50 40 36 32Z" fill="#9fd0c7" />
            <path d="M18 40 40 40 42 62 28 66 18 56Z" fill="#cfe8e2" />
            <path d="M60 46 88 44 92 70 72 94 62 70Z" fill="#b5dbd3" />
            <path d="M28 64 58 62 66 92 40 98 30 84Z" fill="#a8d6cd" />
          </svg>
          <span v-for="l in LABELS" :key="l[0]" class="pointer-events-none absolute text-[11px] font-extrabold uppercase tracking-wide text-deep" :style="{ left: `${l[1]}%`, top: `${l[2]}%` }">{{ l[0] }}</span>
          <button v-for="p in pins" :key="p.d.id" type="button" class="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center" :style="{ left: p.left, top: p.top }" :aria-label="p.d.name" :aria-pressed="selected?.id === p.d.id" @click="selected = p.d">
            <span class="rounded-full border-2 border-white bg-teal" :class="selected?.id === p.d.id ? 'h-7 w-7 ring-4 ring-lime' : 'h-4 w-4'" />
          </button>
        </div>
        <div class="space-y-3">
          <article v-if="current" class="card !p-0 overflow-hidden">
            <img :src="current.d.imageUrl" :alt="current.d.imageAlt" class="h-40 w-full object-cover">
            <div class="space-y-2 p-4">
              <h2 class="font-extrabold">{{ current.d.name }}</h2>
              <p class="text-sm text-muted">{{ current.d.municipality }}, {{ current.d.province }}</p>
              <div class="flex flex-wrap gap-2">
                <NuxtLink :to="`/destinations/${current.d.slug}`" class="btn btn-dark min-h-11">View destination</NuxtLink>
                <a :href="`https://www.google.com/maps/search/?api=1&query=${current.lat},${current.lng}`" target="_blank" rel="noopener noreferrer" class="btn btn-ghost min-h-11">Open in Google Maps</a>
              </div>
            </div>
          </article>
          <ul class="max-h-72 overflow-y-auto">
            <li v-for="d in places" :key="d.id"><button class="min-h-11 w-full px-3 py-2 text-left hover:bg-soft" :class="{ 'bg-soft': selected?.id === d.id }" @click="selected = d"><b>{{ d.name }}</b><br><span class="text-sm text-muted">{{ d.municipality }}, {{ d.province }}</span></button></li>
          </ul>
        </div>
      </div>
    </template>
  </section>
</template>
