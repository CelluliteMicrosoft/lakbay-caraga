<script setup lang="ts">
import { useApi } from '~/composables/useApi'
import type { Destination, PaginatedResponse } from '~/types/api'
const { api } = useApi()
const q = ref('')
const total = ref<number | null>(null)
const featured = ref<Destination[]>([])
onMounted(async () => {
  try {
    const r = await api<PaginatedResponse<Destination>>('/destinations', { query: { limit: 3 } })
    featured.value = r.data; total.value = r.meta.total
  } catch { /* the hero still works offline */ }
})
const hero = computed(() => ({ background: featured.value[0]?.imageUrl ? `url(${featured.value[0].imageUrl}) center/cover, #073e44` : '#073e44' }))
const go = () => navigateTo({ path: '/search', query: q.value.trim() ? { q: q.value.trim() } : {} })
</script>

<template>
  <section class="relative text-white min-h-[560px] lg:min-h-[660px] flex items-center" :style="hero">
    <div class="absolute inset-0 bg-gradient-to-r from-deep via-deep/80 to-transparent" />
    <div class="relative mx-auto w-full max-w-6xl px-4 py-16">
      <span class="inline-block rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">Discover northeastern Mindanao</span>
      <h1 class="mt-4 text-5xl lg:text-7xl font-extrabold leading-[1.05] tracking-tight max-w-2xl">
        Go where the<br><span class="text-lime">stories flow.</span>
      </h1>
      <p class="mt-4 max-w-xl text-white/90">Chase waterfalls, cross turquoise rivers, and meet the communities that make Caraga unforgettable.</p>
      <form class="mt-8 flex max-w-xl gap-2 rounded-full bg-white p-2" role="search" @submit.prevent="go">
        <label for="home-search" class="sr-only">Where do you want to wander?</label>
        <input id="home-search" v-model="q" class="flex-1 px-4 text-ink outline-none bg-transparent" placeholder="Where do you want to wander?">
        <button class="btn btn-lime rounded-full">Find a place →</button>
      </form>
      <ul class="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
        <li v-if="total !== null">{{ total }} destinations</li>
        <li><span class="text-lime">✓</span> 100% Caraga</li>
      </ul>
      <NuxtLink to="/destinations" class="btn bg-white text-teal rounded-full mt-6">Explore now →</NuxtLink>
    </div>
  </section>

  <section class="mx-auto max-w-6xl px-4 mt-14">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-sm font-bold text-teal">Featured escapes</p>
        <h2 class="text-3xl font-extrabold">A little wild. Entirely unforgettable.</h2>
        <p class="mt-1 text-muted max-w-xl">Start with places locals return to, each with its own rhythm, flavor, and story.</p>
      </div>
      <NuxtLink to="/destinations" class="btn btn-ghost rounded-full">See all destinations →</NuxtLink>
    </div>
    <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      <DestinationCard v-for="d in featured" :key="d.id" :d="d" />
    </div>
  </section>

  <section class="mx-auto max-w-6xl px-4 mt-14">
    <div class="grid overflow-hidden rounded-3xl bg-teal text-white lg:grid-cols-2">
      <div class="p-8 lg:p-12">
        <span class="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">Travel with care</span>
        <h2 class="mt-4 text-3xl font-extrabold">Let every journey give something back.</h2>
        <p class="mt-3 text-white/90">Choose local guides, respect protected waters, and leave every trail better than you found it.</p>
        <NuxtLink to="/about" class="btn btn-lime rounded-full mt-6">Our mission</NuxtLink>
      </div>
      <div class="min-h-56 bg-deep" />
    </div>
  </section>
</template>
