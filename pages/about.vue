<script setup lang="ts">
import { useApi } from '~/composables/useApi'
import type { Destination, PaginatedResponse } from '~/types/api'
const { api } = useApi()
const total = ref<number | null>(null)
onMounted(async () => {
  try { total.value = (await api<PaginatedResponse<Destination>>('/destinations', { query: { limit: 1 } })).meta.total } catch { /* count is optional */ }
})
const values = [
  { t: 'Discover responsibly', d: 'Travel gently, respect protected waters, and follow local guidance.' },
  { t: 'Support local', d: 'Choose local guides, homestays and food stops so the benefit stays in the community.' },
  { t: 'Travel with context', d: 'Learn the story of each place before you arrive and during your visit.' }
]
const team = [
  { i: 'JL', n: 'Jeah Labastida', r: 'Community storyteller' },
  { i: 'AA', n: 'Ashnea Academia', r: 'Trail & coast editor' },
  { i: 'ER', n: 'Excel Resimo', r: 'Local partnerships' },
  { i: 'EB', n: 'Emmanuel Butal', r: 'Culture & heritage researcher' }
]
</script>

<template>
  <section class="grid lg:grid-cols-2">
    <div class="bg-teal p-8 text-white lg:p-16">
      <span class="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">About Lakbay Caraga</span>
      <h1 class="mt-4 text-4xl lg:text-5xl font-extrabold leading-tight">Rooted in Caraga, made for curious travelers.</h1>
      <p class="mt-4 text-white/90">We tell the region’s story through water, wilderness, heritage, and the people who know every road home.</p>
    </div>
    <div class="min-h-64" style="background:#073e44" role="img" aria-label="Lake Mainit" />
  </section>

  <section class="mx-auto max-w-6xl px-4 mt-14">
    <p class="text-sm font-bold text-teal">The region</p>
    <h2 class="text-3xl font-extrabold">Five provinces. Countless ways to wander.</h2>
    <p class="mt-3 max-w-3xl">Caraga sits on the northeastern edge of Mindanao, where the Pacific meets rivers, lakes and forest. Its landscapes are linked by old routes of trade and movement.</p>
    <p class="mt-3 max-w-3xl">From surf towns to wetlands and heritage sites, each place keeps its own rhythm. Lakbay Caraga puts the useful details in one place, so you can plan with confidence.</p>
    <div class="mt-6 grid gap-4 sm:grid-cols-3">
      <div v-for="v in values" :key="v.t" class="card"><h3 class="font-extrabold">{{ v.t }}</h3><p class="mt-1 text-sm text-muted">{{ v.d }}</p></div>
    </div>
  </section>

  <section class="mt-14 bg-soft py-12">
    <div class="mx-auto max-w-6xl px-4">
      <p class="text-sm font-bold text-teal">Meet the team</p>
      <h2 class="text-3xl font-extrabold">Local voices lead the way.</h2>
      <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div v-for="(m, i) in team" :key="m.i" class="flex items-center gap-4 rounded-3xl bg-white p-4 shadow-sm">
          <span class="grid h-16 w-16 shrink-0 place-items-center rounded-full text-lg font-extrabold" :class="i % 2 ? 'bg-lime text-ink' : 'bg-teal text-white'">{{ m.i }}</span>
          <div><p class="font-extrabold">{{ m.n }}</p><p class="text-sm text-muted">{{ m.r }}</p></div>
        </div>
      </div>
    </div>
  </section>

  <section class="mx-auto max-w-6xl px-4 mt-12">
    <div class="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-teal p-8 text-white">
      <div><h2 class="text-2xl font-extrabold">Ready to find your Caraga story?</h2><p class="text-white/90">Start with a place that makes you curious.</p></div>
      <NuxtLink to="/destinations" class="btn btn-lime rounded-full">Explore {{ total ?? '' }} destinations</NuxtLink>
    </div>
  </section>
</template>
