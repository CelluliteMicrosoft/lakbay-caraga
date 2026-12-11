<script setup lang="ts">
import { useTrip } from '~/composables/useTrip'
import { errorText, useApi } from '~/composables/useApi'
import { SLUGS } from '~/composables/useBookings'
import { usePersisted } from '~/composables/usePersisted'
import type { Destination, PaginatedResponse } from '~/types/api'
import { peso } from '~/utils/format'
const { api } = useApi()
const { stops, move, removeStop, addStop } = useTrip()
const all = ref<Destination[]>([])
const known = ref<Record<string, Destination>>({})
const pick = ref('')
const error = ref('')
const budget = usePersisted('lc2:budget', () => 0)
const guests = usePersisted('lc2:budget-guests', () => 1)
const getDest = (id: string) => known.value[id]
// estimate: first listed entrance fee of each stop, times guests
const spent = computed(() => stops.value.reduce((sum, s) => sum + (getDest(s.destId)?.fees?.[0]?.amountPhp ?? 0), 0) * Math.max(1, guests.value))
async function hydrate() {
  await Promise.all(stops.value.filter(s => !known.value[s.destId]).map(async s => {
    try { known.value[s.destId] = await api<Destination>(`/destinations/${SLUGS[s.destId] ?? s.destId}`) } catch { /* stale stop shows as unavailable */ }
  }))
}
onMounted(async () => {
  try { all.value = (await api<PaginatedResponse<Destination>>('/destinations', { query: { limit: 100 } })).data } catch (e) { error.value = errorText(e) }
  hydrate()
})
watch(() => stops.value.length, hydrate)
function add() { if (pick.value) { addStop(pick.value); pick.value = '' } }
const days = [{ n: 1, title: 'River country' }, { n: 2, title: 'Falls & forest' }, { n: 3, title: 'Island rhythm' }]
const byDay = (day: number) => stops.value.filter(s => s.day === day)
const nextDay = (s: { day: number }) => { s.day = s.day >= 3 ? 1 : s.day + 1 }
const tips = ['Book local boats a day ahead.', 'Keep weather buffers between coastal stops.', 'Start road transfers before sunrise.']
</script>

<template>
  <section class="bg-teal text-white">
    <div class="mx-auto max-w-6xl px-4 py-12">
      <p class="text-sm font-bold text-lime">Your saved journey</p>
      <h1 class="mt-1 text-3xl lg:text-5xl font-extrabold">Three days, one wild coast.</h1>
      <p class="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
        <span class="rounded-full bg-white/15 px-3 py-1">May 16–19</span>
        <span class="rounded-full bg-white/15 px-3 py-1">{{ stops.length }} saved stops</span>
      </p>
    </div>
  </section>

  <div class="mx-auto max-w-6xl px-4 mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
    <div class="space-y-5">
      <section v-for="day in days" :key="day.n" class="card">
        <div class="flex items-center justify-between">
          <h2 class="font-extrabold">Day {{ day.n }}: {{ day.title }}</h2>
          <span class="grid h-8 w-8 place-items-center rounded-full bg-soft font-bold text-teal">{{ byDay(day.n).length }}</span>
        </div>
        <ul v-if="byDay(day.n).length" class="mt-3 space-y-3">
          <li v-for="s in byDay(day.n)" :key="s.destId" class="flex flex-wrap items-center gap-3 rounded-2xl bg-sand p-3">
            <img :src="getDest(s.destId)?.imageUrl" :alt="getDest(s.destId)?.imageAlt || ''" class="h-14 w-14 shrink-0 rounded-xl object-cover">
            <div class="min-w-0 flex-1">
              <p class="font-bold">{{ getDest(s.destId)?.name ?? 'Place unavailable' }}</p>
              <p class="text-sm text-muted">{{ s.time }} · {{ s.duration }}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <button class="btn btn-ghost rounded-full !py-1" aria-label="Move up" @click="move(s, -1)">Up</button>
              <button class="btn btn-ghost rounded-full !py-1" aria-label="Move down" @click="move(s, 1)">Down</button>
              <button class="btn btn-ghost rounded-full !py-1" @click="nextDay(s)">Next day</button>
              <button class="btn btn-ghost rounded-full !py-1 !border-red-700 !text-red-700" :aria-label="`Remove ${getDest(s.destId)?.name}`" @click="removeStop(s)">Remove</button>
            </div>
          </li>
        </ul>
        <p v-else class="mt-3 text-sm text-muted">Room for another adventure.</p>
      </section>
    </div>

    <aside class="h-fit rounded-3xl bg-teal p-6 text-white lg:sticky lg:top-24">
      <h2 class="text-xl font-extrabold">Trip snapshot</h2>
      <p class="mt-3"><b class="text-3xl">286 km</b><br><span class="text-white/80">estimated route</span></p>
      <p class="mt-3"><b class="text-3xl">3 days</b><br><span class="text-white/80">easy pace</span></p>
      <ul class="mt-4 space-y-2 text-sm">
        <li v-for="t in tips" :key="t" class="flex gap-2"><span class="text-lime">✓</span>{{ t }}</li>
      </ul>
      <div class="mt-5 space-y-2 rounded-2xl bg-white/10 p-3">
        <h3 class="font-extrabold">My budget</h3>
        <label class="block text-sm font-semibold">Budget (₱) <input v-model.number="budget" type="number" min="0" class="input min-h-11 text-ink"></label>
        <label class="block text-sm font-semibold">Guests <input v-model.number="guests" type="number" min="1" class="input min-h-11 text-ink"></label>
        <p class="text-sm">Entrance fees: <b>{{ peso(spent) }}</b></p>
        <p class="text-sm" aria-live="polite">{{ budget ? (budget >= spent ? `${peso(budget - spent)} left` : `${peso(spent - budget)} over budget`) : 'Enter a budget to compare.' }}</p>
      </div>
      <p v-if="error" role="alert" class="mt-3 text-sm">{{ error }}</p>
      <div class="mt-4 flex gap-2"><label class="sr-only" for="addstop">Add a place</label>
        <select id="addstop" v-model="pick" class="input min-h-11 text-ink"><option value="">Add a place…</option><option v-for="d in all" :key="d.id" :value="d.slug">{{ d.name }}</option></select>
        <button class="btn min-h-11 rounded-full bg-white text-teal" :disabled="!pick" @click="add">Add</button></div>
    </aside>
  </div>
</template>
