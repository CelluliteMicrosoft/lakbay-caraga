<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { Category, Destination, Municipality, PaginatedResponse, Province } from '~/types/api'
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
  </section>
</template>
