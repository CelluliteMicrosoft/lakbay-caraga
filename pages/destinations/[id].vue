<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import { useFavorites } from '~/composables/useFavorites'
import { useTrip } from '~/composables/useTrip'
import type { Destination } from '~/types/api'
import { peso } from '~/utils/format'
const { api } = useApi()
const route = useRoute()
const { isSaved, load, toggle } = useFavorites()
const { addStop } = useTrip()
const d = ref<Destination | null>(null)
const error = ref('')
function add() { if (d.value) { addStop(d.value.slug); navigateTo('/itinerary') } }
onMounted(async () => {
  load()
  try { d.value = await api<Destination>(`/destinations/${route.params.id}`) }
  catch (e) { error.value = errorText(e) }
})
</script>

<template>
  <section class="mx-auto max-w-4xl space-y-5 px-4 py-10">
    <NuxtLink to="/destinations" class="font-bold text-teal underline">All destinations</NuxtLink>
    <p v-if="error" role="alert" class="card">{{ error }}</p>
    <p v-else-if="!d" role="status">Loading…</p>
    <template v-else>
      <img :src="d.imageUrl" :alt="d.imageAlt" class="h-64 w-full rounded-2xl object-cover">
      <h1 class="text-3xl font-extrabold">{{ d.name }}</h1>
      <p class="text-muted">{{ d.municipality }}, {{ d.province }} · Daily capacity: {{ d.capacity }} guests</p>
      <div class="flex flex-wrap gap-2">
        <NuxtLink :to="`/book/${d.slug}`" class="btn btn-lime min-h-11">Book Visit</NuxtLink>
        <button class="btn btn-ghost min-h-11" :aria-pressed="isSaved(d.slug)" @click="toggle(d.slug)">{{ isSaved(d.slug) ? 'Saved' : 'Save place' }}</button>
        <button class="btn btn-ghost min-h-11" @click="add">Add to itinerary</button>
      </div>
      <p>{{ d.description }}</p>
      <p v-if="d.bestTime"><b>Best time:</b> {{ d.bestTime }}</p>
      <p v-if="d.gettingThere"><b>Getting there:</b> {{ d.gettingThere }}</p>
      <div class="card"><h2 class="font-extrabold">Entrance fees</h2><p v-if="!d.fees?.length">No fees listed.</p><ul><li v-for="f in d.fees" :key="f.id">{{ f.label }}: {{ peso(f.amountPhp) }}</li></ul></div>
      <div class="card"><h2 class="font-extrabold">Opening hours</h2><p v-if="!d.openingHours?.length">Not listed.</p><ul><li v-for="h in d.openingHours" :key="h.id">{{ h.days }}: {{ h.opensCloses }}</li></ul></div>
      <div class="card"><h2 class="font-extrabold">Highlights and tips</h2><ul><li v-for="t in d.highlightTips" :key="t.id"><b class="capitalize">{{ t.kind }}:</b> {{ t.text }}</li></ul></div>
    </template>
  </section>
</template>
