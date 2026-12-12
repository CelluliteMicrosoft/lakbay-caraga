<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { Category, Destination, Municipality, PaginatedResponse, Province, TourPackage } from '~/types/api'
import BudgetRange from '~/components/BudgetRange.vue'
import { budgetRangeRank, budgetRangeBadge } from '~/composables/useBudgetRange'
import type { BudgetRangeValue, BudgetRangeItem } from '~/composables/useBudgetRange'
import { peso } from '~/utils/format'
const { api } = useApi()
const route = useRoute()
const filter = reactive({ q: String(route.query.q ?? ''), provinceId: '', municipalityId: '', categoryId: '', sort: 'newest', isFree: false })
const provinces = ref<Province[]>([])
const towns = ref<Municipality[]>([])
const categories = ref<Category[]>([])
const result = ref<PaginatedResponse<Destination> | null>(null)
const page = ref(1)
const error = ref('')
let latest = 0

async function search(to = 1) {
  const run = ++latest
  page.value = to; error.value = ''; result.value = null
  const query = Object.fromEntries(Object.entries({ ...filter, q: filter.q.trim(), page: to, limit: 12 }).filter(([, v]) => v !== '' && v !== false))
  try {
    const data = await api<PaginatedResponse<Destination>>('/destinations', { query })
    if (run === latest) result.value = data
  } catch (e) { if (run === latest) error.value = errorText(e) }
}
async function pickProvince() {
  filter.municipalityId = ''; towns.value = []
  search()
  const id = filter.provinceId
  if (!id) return
  try {
    const list = await api<Municipality[]>('/municipalities', { query: { provinceId: id } })
    if (id === filter.provinceId) towns.value = list
  } catch (e) { error.value = errorText(e) }
}
function clear() { Object.assign(filter, { q: '', provinceId: '', municipalityId: '', categoryId: '', sort: 'newest', isFree: false }); towns.value = []; search() }
watch(() => route.query.q, q => { filter.q = String(q ?? ''); search() })
onMounted(async () => {
  search()
  try { [provinces.value, categories.value] = await Promise.all([api<Province[]>('/provinces'), api<Category[]>('/categories')]) }
  catch (e) { error.value = errorText(e) }
})
const budget_active = ref<BudgetRangeValue | null>(null)
const budget_items = ref<(BudgetRangeItem<Destination> & { tour: TourPackage })[]>([])
const budget_loading = ref(false)
const budget_error = ref('')
const budget_unknown = ref(0)
let budget_request = 0
const budget_results = computed(() => budget_active.value ? (() => {
  const ranked = budgetRangeRank(budget_items.value, budget_active.value)
  const seen = new Set<number>()
  const items = ranked.items.filter(entry => {
    if (seen.has(entry.item.id)) return false
    seen.add(entry.item.id)
    return true
  })
  return { ...ranked, items, count: ranked.fallback ? 0 : items.length }
})() : { items: [], count: 0, fallback: false })
function budget_reset() {
  budget_request++; budget_active.value = null; budget_items.value = []; budget_loading.value = false; budget_error.value = ''; budget_unknown.value = 0
}
function budget_apply(value: BudgetRangeValue) {
  budget_active.value = value
  search()
}
async function budget_load() {
  const request = ++budget_request
  if (!budget_active.value) return
  budget_loading.value = true; budget_error.value = ''; budget_items.value = []; budget_unknown.value = 0
  const query = Object.fromEntries(Object.entries({ ...filter, q: filter.q.trim(), page: 1, limit: 12 }).filter(([, v]) => v !== '' && v !== false))
  try {
    const first = await api<PaginatedResponse<Destination>>('/destinations', { query })
    if (request !== budget_request) return
    const all = [...first.data]
    for (let p = 2; p <= first.meta.totalPages; p++) {
      const next = await api<PaginatedResponse<Destination>>('/destinations', { query: { ...query, page: p } })
      if (request !== budget_request) return
      all.push(...next.data)
    }
    const tourQuery = { page: 1, limit: 100 }
    const firstTours = await api<PaginatedResponse<TourPackage>>('/tour-packages', { query: tourQuery })
    if (request !== budget_request) return
    const tours = [...firstTours.data]
    for (let p = 2; p <= firstTours.meta.totalPages; p++) {
      const next = await api<PaginatedResponse<TourPackage>>('/tour-packages', { query: { ...tourQuery, page: p } })
      if (request !== budget_request) return
      tours.push(...next.data)
    }
    const priced = all.flatMap(item => tours.filter(tour =>
      Number.isFinite(tour.pricing?.basePrice) && tour.pricing.basePrice >= 0 &&
      tour.stops?.some(stop => stop.destination.id === item.id)
    ).map(tour => ({ item, tour, cost: tour.pricing.basePrice, rating: Number(tour.avgRating ?? item.avgRating ?? 0) || 0 })))
    if (request !== budget_request) return
    budget_items.value = priced
    budget_unknown.value = all.filter(item => !priced.some(entry => entry.item.id === item.id)).length
  } catch (e) {
    if (request === budget_request) budget_error.value = errorText(e)
  } finally {
    if (request === budget_request) budget_loading.value = false
  }
}
onBeforeUnmount(() => { budget_request++ })
watch(result, value => {
  if (!budget_active.value) return
  if (!value) { budget_request++; budget_loading.value = true; budget_items.value = []; return }
  budget_load()
}, { flush: 'sync' })
</script>

<template>
  <section class="mx-auto max-w-6xl space-y-5 px-4 py-10">
    <h1 class="text-3xl font-extrabold">Explore destinations</h1>
    <form class="card flex flex-wrap items-end gap-3" role="search" @submit.prevent="search()">
      <label class="grow font-bold">Search <input v-model="filter.q" maxlength="100" class="input min-h-11"></label>
      <label class="font-bold">Province <select v-model="filter.provinceId" class="input min-h-11" @change="pickProvince"><option value="">All</option><option v-for="p in provinces" :key="p.id" :value="String(p.id)">{{ p.name }}</option></select></label>
      <label class="font-bold">Municipality <select v-model="filter.municipalityId" class="input min-h-11" :disabled="!filter.provinceId" @change="search()"><option value="">All</option><option v-for="m in towns" :key="m.id" :value="String(m.id)">{{ m.name }}</option></select></label>
      <label class="font-bold">Category <select v-model="filter.categoryId" class="input min-h-11" @change="search()"><option value="">All</option><option v-for="c in categories" :key="c.id" :value="String(c.id)">{{ c.name }}</option></select></label>
      <label class="font-bold">Sort <select v-model="filter.sort" class="input min-h-11" @change="search()"><option value="newest">Newest</option><option value="name_asc">Name A–Z</option><option value="rating_desc">Top rated</option></select></label>
      <label class="flex min-h-11 items-center gap-2 font-bold"><input v-model="filter.isFree" type="checkbox" @change="search()"> Free entry</label>
      <button class="btn btn-dark min-h-11">Search</button>
      <button type="button" class="btn btn-ghost min-h-11" @click="clear">Clear</button>
    </form>
    <BudgetRange description="Find destinations included in travel and tour packages within your budget per person (base price without food)." @apply="budget_apply" @reset="budget_reset" />
    <template v-if="!budget_active">
    <p v-if="error" role="alert" class="card text-red-700">{{ error }}</p>
    <p v-else-if="!result" role="status">Loading…</p>
    <template v-else>
      <p class="text-sm text-muted" aria-live="polite">{{ result.meta.total }} destinations</p>
      <p v-if="!result.data.length" class="card">No matches. Try removing a filter.</p>
      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"><DestinationCard v-for="d in result.data" :key="d.id" :d="d" /></div>
      <div v-if="result.meta.totalPages > 1" class="flex items-center gap-3">
        <button class="btn btn-ghost min-h-11" :disabled="page <= 1" @click="search(page - 1)">Previous</button>
        <span>Page {{ page }} of {{ result.meta.totalPages }}</span>
        <button class="btn btn-ghost min-h-11" :disabled="page >= result.meta.totalPages" @click="search(page + 1)">Next</button>
      </div>
    </template>
    </template>
    <template v-if="budget_active">
      <p v-if="error || budget_error" role="alert" class="card text-red-700">{{ error || budget_error }}</p>
      <p v-else-if="budget_loading || !result" role="status">Finding budget matches…</p>
      <template v-else>
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <p class="text-sm text-muted" aria-live="polite">{{ budget_results.count }} spots match your budget.</p>
          <p class="text-sm font-bold text-teal">Best Match</p>
        </div>
        <p v-if="budget_results.fallback" class="card mb-4 text-sm">No exact matches. Here are the closest available options.</p>
        <p v-if="budget_unknown" class="text-sm text-muted mb-4">{{ budget_unknown }} destination(s) have no linked package with a valid price.</p>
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
              <span class="text-sm font-bold text-teal">{{ peso(entry.cost) }} / person</span>
            </div>
            <DestinationCard :d="entry.item" class="flex-1" />
            <div class="card space-y-2">
              <p class="font-bold">{{ entry.tour.name }}</p>
              <p class="text-sm text-muted">{{ entry.tour.durationDays }} day(s) · Base package price without food</p>
              <ul v-if="entry.tour.inclusions?.some(i => i.isIncluded)" class="list-disc pl-5 text-sm">
                <li v-for="i in entry.tour.inclusions.filter(i => i.isIncluded)" :key="i.id">{{ i.item }}</li>
              </ul>
              <NuxtLink :to="`/tours/${entry.tour.slug}`" class="btn btn-dark">View travel package</NuxtLink>
            </div>
          </div>
        </div>
      </template>
    </template>
  </section>
</template>
