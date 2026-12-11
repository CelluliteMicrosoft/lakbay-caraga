<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { Booking, Destination, PaginatedResponse, Role, TourPackage, User } from '~/types/api'
definePageMeta({ middleware: 'staff' })
const { api, session } = useApi()
const TABS = ['Bookings', 'Destinations', 'Tours', 'Users'] as const
const tab = ref<typeof TABS[number]>('Bookings')
const page = ref(1)
const pages = ref(1)
const bookings = ref<Booking[]>([])
const places = ref<Destination[]>([])
const tours = ref<TourPackage[]>([])
const editing = ref<string | null | undefined>(undefined) // undefined = closed, null = new
const users = ref<User[]>([])
const roles = ref<Role[]>([])
const error = ref('')
const busy = ref(false)

async function load() {
  const query = { page: page.value, limit: 50 }
  error.value = ''; busy.value = true
  try {
    if (tab.value === 'Bookings') { const r = await api<PaginatedResponse<Booking>>('/bookings', { query }); bookings.value = r.data; pages.value = r.meta.totalPages }
    else if (tab.value === 'Destinations') { const r = await api<PaginatedResponse<Destination>>('/destinations', { query }); places.value = r.data; pages.value = r.meta.totalPages }
    else if (tab.value === 'Tours') { const r = await api<PaginatedResponse<TourPackage>>('/tour-packages', { query }); tours.value = r.data; pages.value = r.meta.totalPages }
    else {
      const [r, all] = await Promise.all([api<PaginatedResponse<User>>('/users', { query }), api<Role[]>('/roles')])
      users.value = r.data; roles.value = all; pages.value = r.meta.totalPages
    }
  } catch (e) { error.value = errorText(e) }
  busy.value = false
}
async function change(path: string, method: 'PATCH' | 'DELETE', body: object | undefined, question: string) {
  if (!confirm(question)) return
  try { await api(path, { method, body }); await load() } catch (e) { error.value = errorText(e) }
}
const setStatus = (id: string, status: string) => change(`/bookings/${id}/status`, 'PATCH', { status }, `Mark this booking ${status}?`)
function open(t: typeof TABS[number]) { tab.value = t; editing.value = undefined; page.value = 1; load() }
onMounted(load)
</script>

<template>
  <section class="mx-auto max-w-5xl space-y-4 px-4 py-10">
    <h1 class="text-3xl font-extrabold">Staff dashboard</h1>
    <div class="flex flex-wrap gap-2"><button v-for="t in TABS" :key="t" class="chip min-h-11" :class="{ 'chip-on': tab === t }" :aria-pressed="tab === t" @click="open(t)">{{ t }}</button></div>
    <p v-if="error" role="alert" class="card text-red-700">{{ error }}</p>
    <p v-if="busy" role="status">Loading…</p>
    <template v-else-if="tab === 'Bookings'">
      <p v-if="!bookings.length">No bookings.</p>
      <div v-for="b in bookings" :key="b.id" class="card flex flex-wrap items-center justify-between gap-2">
        <span>{{ b.target?.name }} · {{ b.visitDate }} · {{ b.guests }} guest(s) · <StatusBadge :status="b.status" /></span>
        <span class="flex flex-wrap gap-2"><button v-for="s in ['Confirmed', 'Completed', 'Cancelled']" :key="s" class="btn btn-ghost min-h-11" :disabled="b.status === s" @click="setStatus(b.id, s)">{{ s }}</button></span>
      </div>
    </template>
    <template v-else-if="tab === 'Destinations' || tab === 'Tours'">
      <DestinationForm v-if="tab === 'Destinations' && editing !== undefined" :key="editing ?? 'new'" :slug="editing" @saved="load" />
      <TourForm v-if="tab === 'Tours' && editing !== undefined" :key="editing ?? 'new'" :slug="editing" @saved="load" />
      <button class="btn btn-dark min-h-11" @click="editing = null">{{ tab === 'Tours' ? 'New tour package' : 'New destination' }}</button>
      <div v-for="t in tab === 'Tours' ? tours : []" :key="t.id" class="card flex flex-wrap items-center justify-between gap-2">
        <span>{{ t.name }}</span><button class="btn btn-ghost min-h-11" @click="editing = t.slug">Edit</button>
      </div>
      <div v-for="d in tab === 'Destinations' ? places : []" :key="d.id" class="card flex flex-wrap items-center justify-between gap-2">
        <span>{{ d.name }} · {{ d.municipality }}</span>
        <button class="btn btn-ghost min-h-11" @click="editing = d.slug">Edit</button>
        <button class="btn btn-ghost min-h-11" @click="change(`/destinations/${d.id}`, 'DELETE', undefined, `Deactivate ${d.name}?`)">Deactivate</button>
      </div>
    </template>
    <template v-else>
      <p class="text-sm">Roles: {{ roles.map(r => r.name).join(', ') }}</p>
      <div v-for="u in users" :key="u.id" class="card flex flex-wrap items-center justify-between gap-2">
        <span class="break-all">{{ u.name }} · {{ u.email }} · {{ u.role }} · {{ u.isActive ? 'Active' : 'Inactive' }}</span>
        <button class="btn btn-ghost min-h-11" :disabled="u.id === session?.user.id" @click="change(`/users/${u.id}`, 'PATCH', { isActive: !u.isActive }, `${u.isActive ? 'Deactivate' : 'Activate'} ${u.name}?`)">{{ u.isActive ? 'Deactivate' : 'Activate' }}</button>
      </div>
    </template>
    <div v-if="pages > 1" class="flex items-center gap-3">
      <button class="btn btn-ghost min-h-11" :disabled="page <= 1" @click="page--; load()">Previous</button>
      <span>Page {{ page }} of {{ pages }}</span>
      <button class="btn btn-ghost min-h-11" :disabled="page >= pages" @click="page++; load()">Next</button>
    </div>
  </section>
</template>
