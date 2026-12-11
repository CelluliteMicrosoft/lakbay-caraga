<script setup lang="ts">
import { useFavorites } from '~/composables/useFavorites'
definePageMeta({ middleware: 'auth' })
const { items, error, load, toggle } = useFavorites()
onMounted(() => load(true))
</script>

<template>
  <section class="mx-auto max-w-4xl space-y-4 px-4 py-10">
    <h1 class="text-3xl font-extrabold">Saved places</h1>
    <p v-if="error" role="alert" class="card">{{ error }}</p>
    <p v-else-if="!items" role="status">Loading…</p>
    <p v-else-if="!items.length" class="card">Nothing saved yet. <NuxtLink to="/destinations" class="font-bold text-teal underline">Browse destinations</NuxtLink></p>
    <article v-for="f in items ?? []" :key="f.destination.id" class="card flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="font-extrabold">{{ f.destination.name }}</h2>
        <p class="text-sm text-muted">{{ f.destination.municipality }}, {{ f.destination.province }}</p>
        <p class="text-sm">{{ f.destination.summary }}</p>
      </div>
      <button class="btn btn-ghost" @click="toggle(f.destination.slug)">Remove</button>
    </article>
  </section>
</template>
