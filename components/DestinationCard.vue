<script setup lang="ts">
import { useFavorites } from '~/composables/useFavorites'
import type { Destination } from '~/types/api'
defineProps<{ d: Destination }>()
const { isSaved, load, toggle } = useFavorites()
onMounted(() => load())
</script>

<template>
  <article class="card flex flex-col overflow-hidden !p-0">
    <img :src="d.imageUrl" :alt="d.imageAlt" loading="lazy" class="h-40 w-full object-cover">
    <div class="flex flex-1 flex-col gap-2 p-5">
      <h3 class="text-lg font-extrabold">{{ d.name }}</h3>
      <p class="text-sm text-muted">{{ d.municipality }}, {{ d.province }} · {{ d.categories.map(c => c.name).join(', ') }}</p>
      <p class="text-sm">{{ d.summary }}</p>
      <div class="mt-auto flex flex-wrap gap-2 pt-2">
        <NuxtLink :to="`/destinations/${d.slug}`" class="btn btn-dark min-h-11">View destination</NuxtLink>
        <button class="btn btn-ghost min-h-11" :aria-pressed="isSaved(d.slug)" @click="toggle(d.slug)">{{ isSaved(d.slug) ? 'Saved' : 'Save' }}</button>
      </div>
    </div>
  </article>
</template>
