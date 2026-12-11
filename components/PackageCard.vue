<script setup lang="ts">
import type { TourPackage } from '~/types/api'
import { peso } from '~/utils/format'
defineProps<{ tour: TourPackage }>()
const broken = ref(false)
</script>

<template>
  <article class="card overflow-hidden !p-0">
    <div class="h-40 bg-gradient-to-br from-teal to-lime">
      <img v-if="tour.imageUrl && !broken" :src="tour.imageUrl" :alt="tour.imageAlt" class="h-full w-full object-cover" @error="broken = true">
    </div>
    <div class="space-y-2 p-5">
      <p class="text-xs font-bold text-teal">{{ tour.tourType }}, {{ tour.durationDays }} day(s), {{ tour.stops.length }} stop(s)</p>
      <h2 class="text-lg font-extrabold">{{ tour.name }}</h2>
      <p class="text-sm text-muted">{{ tour.summary }}</p>
      <p class="font-bold">From {{ peso(tour.pricing.basePrice) }} per person</p>
      <NuxtLink :to="`/tours/${tour.slug}`" class="btn btn-dark">View tour</NuxtLink>
    </div>
  </article>
</template>
