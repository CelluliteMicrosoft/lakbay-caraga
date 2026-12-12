<script setup lang="ts">
import PackageCard from '~/components/PackageCard.vue'
import { errorText, useApi } from '~/composables/useApi'
import type { PaginatedResponse, TourPackage } from '~/types/api'
import BudgetRange from '~/components/BudgetRange.vue'
import { budgetRangeRank, budgetRangeBadge } from '~/composables/useBudgetRange'
import type { BudgetRangeValue, BudgetRangeItem } from '~/composables/useBudgetRange'
const { api } = useApi()
const { data, error, status, refresh } = useAsyncData('tours', () =>
  api<PaginatedResponse<TourPackage>>('/tour-packages', { query: { limit: 100 } }))
const budget_active = ref<BudgetRangeValue | null>(null)
const budget_items = ref<BudgetRangeItem<TourPackage>[]>([])
const budget_loading = ref(false)
const budget_error = ref('')
const budget_unknown = ref(0)
let budget_request = 0
const budget_results = computed(() => budget_active.value ? budgetRangeRank(budget_items.value, budget_active.value) : { items: [], count: 0, fallback: false })
function budget_reset() {
  budget_request++; budget_active.value = null; budget_items.value = []; budget_loading.value = false; budget_error.value = ''; budget_unknown.value = 0
}
function budget_apply(value: BudgetRangeValue) {
  budget_active.value = value
  budget_load()
}
async function budget_load() {
  const request = ++budget_request
  if (!budget_active.value) return
  budget_loading.value = true; budget_error.value = ''; budget_items.value = []; budget_unknown.value = 0
  const query = { page: 1, limit: 100 }
  try {
    const first = await api<PaginatedResponse<TourPackage>>('/tour-packages', { query })
    if (request !== budget_request) return
    const all = [...first.data]
    for (let p = 2; p <= first.meta.totalPages; p++) {
      const next = await api<PaginatedResponse<TourPackage>>('/tour-packages', { query: { ...query, page: p } })
      if (request !== budget_request) return
      all.push(...next.data)
    }
    const priced = all.filter(item => Number.isFinite(item.pricing?.basePrice) && item.pricing.basePrice >= 0)
      .map(item => ({ item, cost: item.pricing.basePrice, rating: Number(item.avgRating ?? 0) || 0 }))
    if (request !== budget_request) return
    budget_items.value = priced
    budget_unknown.value = all.length - priced.length
  } catch (e) {
    if (request === budget_request) budget_error.value = errorText(e)
  } finally {
    if (request === budget_request) budget_loading.value = false
  }
}
onBeforeUnmount(() => { budget_request++ })
</script>

<template>
  <section class="mx-auto max-w-6xl px-4 py-10">
    <h1 class="mb-6 text-3xl font-extrabold">Tour packages</h1>
    <BudgetRange description="Find travel and tour packages within your budget per person (base price without food)." @apply="budget_apply" @reset="budget_reset" />
    <template v-if="!budget_active">
    <p v-if="status === 'pending'" role="status">Loading tours…</p>
    <div v-else-if="error" role="alert" class="card space-y-3">
      <p>{{ errorText(error.cause ?? error) }}</p>
      <button class="btn btn-dark" @click="refresh()">Retry</button>
    </div>
    <p v-else-if="!data?.data.length">No tour packages yet.</p>
    <div v-else class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <PackageCard v-for="t in data.data" :key="t.id" :tour="t" />
    </div>
    </template>
    <template v-if="budget_active">
      <p v-if="budget_error" role="alert" class="card text-red-700">{{ budget_error }}</p>
      <p v-else-if="budget_loading" role="status">Finding budget matches…</p>
      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <p class="text-sm text-muted" aria-live="polite">{{ budget_results.count }} packages match your budget.</p>
          <p class="text-sm font-bold text-teal">Best Match</p>
        </div>
        <p v-if="budget_results.fallback" class="card mb-4 text-sm">No exact matches. Here are the closest available options.</p>
        <p v-if="budget_unknown" class="text-sm text-muted mb-4">{{ budget_unknown }} result(s) could not be compared because prices are unavailable.</p>
        <p v-if="!budget_results.items.length" class="card">No nearby matches. Try adjusting your budget range.</p>
        <div v-else class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="entry in budget_results.items" :key="entry.item.id" class="flex flex-col gap-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="rounded-full px-3 py-1 text-xs font-bold" :class="{
                'bg-green-100 text-green-700': budgetRangeBadge(entry.cost, budget_active) === 'Budget-Friendly',
                'bg-teal text-white': budgetRangeBadge(entry.cost, budget_active) === 'Best Value',
                'bg-amber-100 text-amber-800': budgetRangeBadge(entry.cost, budget_active) === 'Premium Pick',
                'bg-gray-100 text-gray-700': entry.cost < budget_active.min,
                'bg-red-100 text-red-700': entry.cost > budget_active.max
              }">{{ budgetRangeBadge(entry.cost, budget_active) }}</span>
              
            </div>
            <PackageCard :tour="entry.item" class="flex-1" />
          </div>
        </div>
      </template>
    </template>
  </section>
</template>
