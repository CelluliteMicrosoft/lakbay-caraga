<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { TourPackage, TourSchedule } from '~/types/api'
import { peso } from '~/utils/format'
const { api } = useApi()
const route = useRoute()
const { data, error, status } = useAsyncData(`tour-${route.params.id}`, async () => {
  const tour = await api<TourPackage>(`/tour-packages/${route.params.id}`)
  const schedules = await api<TourSchedule[]>(`/tour-packages/${tour.id}/schedules`)
  return { tour, schedules }
})
</script>

<template>
  <section class="mx-auto max-w-4xl space-y-6 px-4 py-10">
    <p v-if="status === 'pending'" role="status">Loading tour…</p>
    <p v-else-if="error" role="alert" class="card">{{ errorText(error.cause ?? error) }}</p>
    <template v-else-if="data">
      <header>
        <h1 class="text-3xl font-extrabold">{{ data.tour.name }}</h1>
        <p class="text-muted">{{ data.tour.description }}</p>
      </header>
      <div class="card">
        <h2 class="font-extrabold">Itinerary</h2>
        <ol><li v-for="s in data.tour.stops" :key="s.order">Day {{ s.dayNumber }}: {{ s.destination.name }}, {{ s.destination.municipality }}</li></ol>
      </div>
      <div class="card">
        <h2 class="font-extrabold">Price per person</h2>
        <p>Without food: {{ peso(data.tour.pricing.basePrice) }}. With food: {{ peso(data.tour.pricing.foodIncludedPrice) }}.</p>
        <p>Down payment: {{ data.tour.downPayment.percent }}%. Group size: {{ data.tour.minGroupSize }} to {{ data.tour.maxGroupSize }}.</p>
      </div>
      <div class="card">
        <h2 class="font-extrabold">Inclusions</h2>
        <ul><li v-for="i in data.tour.inclusions" :key="i.id">{{ i.isIncluded ? '✓' : '✗' }} {{ i.item }}</li></ul>
      </div>
      <div class="card">
        <h2 class="font-extrabold">Schedules</h2>
        <p v-if="!data.schedules.length">No upcoming departures.</p>
        <ul><li v-for="s in data.schedules" :key="s.id">{{ s.departureDate }}: {{ s.remainingSlots }} of {{ s.maxSlots }} slots left ({{ s.status }}{{ s.openForJoiners ? ', open to joiners' : '' }}) <NuxtLink v-if="s.status === 'Open' && s.remainingSlots > 0" :to="{ path: `/book/${data.tour.slug}`, query: { type: 'tour', date: s.departureDate } }" class="btn btn-ghost min-h-11">Book this date</NuxtLink></li></ul>
      </div>
      <NuxtLink :to="`/book/${data.tour.slug}?type=tour`" class="btn btn-dark min-h-11">Book Tour</NuxtLink>
    </template>
  </section>
</template>
