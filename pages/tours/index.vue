<script setup lang="ts">
import PackageCard from '~/components/PackageCard.vue'
import { errorText, useApi } from '~/composables/useApi'
import type { PaginatedResponse, TourPackage } from '~/types/api'
const { api } = useApi()
const { data, error, status, refresh } = useAsyncData('tours', () =>
  api<PaginatedResponse<TourPackage>>('/tour-packages', { query: { limit: 100 } }))
</script>

<template>
  <section class="mx-auto max-w-6xl px-4 py-10">
    <h1 class="mb-6 text-3xl font-extrabold">Tour packages</h1>
    <p v-if="status === 'pending'" role="status">Loading tours…</p>
    <div v-else-if="error" role="alert" class="card space-y-3">
      <p>{{ errorText(error.cause ?? error) }}</p>
      <button class="btn btn-dark" @click="refresh()">Retry</button>
    </div>
    <p v-else-if="!data?.data.length">No tour packages yet.</p>
    <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <PackageCard v-for="t in data.data" :key="t.id" :tour="t" />
    </div>
  </section>
</template>
