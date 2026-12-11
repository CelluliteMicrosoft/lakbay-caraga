<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { Destination, PaginatedResponse, TourPackage, TourSchedule } from '~/types/api'
const props = defineProps<{ slug: string | null }>()
const emit = defineEmits<{ saved: [] }>()
const { api } = useApi()
const places = ref<Destination[]>([])
const schedules = ref<TourSchedule[]>([])
const cur = ref<TourPackage | null>(null)
const f = reactive({ slug: '', name: '', summary: '', tourType: 'Land Tour', durationDays: 1, priceWithFood: 0, priceWithoutFood: 0, minGroupSize: 2, maxGroupSize: 10, imageUrl: '', imageAlt: '', stops: [] as number[] })
const sch = reactive({ departureDate: '', maxSlots: 10, openForJoiners: false })
const msg = ref('')
const error = ref('')

async function load() {
  if (!props.slug) return
  cur.value = await api<TourPackage>(`/tour-packages/${props.slug}`)
  const t = cur.value
  Object.assign(f, { name: t.name, summary: t.summary, tourType: t.tourType, durationDays: t.durationDays, priceWithFood: t.pricing.foodIncludedPrice, priceWithoutFood: t.pricing.basePrice, minGroupSize: t.minGroupSize, maxGroupSize: t.maxGroupSize, imageUrl: t.imageUrl, imageAlt: t.imageAlt, stops: t.stops.map(s => s.destination.id) })
  schedules.value = await api<TourSchedule[]>(`/tour-packages/${t.id}/schedules`)
}
onMounted(async () => {
  try { places.value = (await api<PaginatedResponse<Destination>>('/destinations', { query: { limit: 100 } })).data; await load() }
  catch (e) { error.value = errorText(e) }
})
const run = async (job: () => Promise<unknown>, ok: string) => {
  error.value = msg.value = ''
  try { await job(); msg.value = ok; if (props.slug) await load(); emit('saved') } catch (e) { error.value = errorText(e) }
}
const core = () => ({ name: f.name.trim(), summary: f.summary.trim(), tourType: f.tourType, durationDays: f.durationDays, priceWithFood: f.priceWithFood, priceWithoutFood: f.priceWithoutFood, minGroupSize: f.minGroupSize, maxGroupSize: f.maxGroupSize, imageUrl: f.imageUrl.trim(), imageAlt: f.imageAlt.trim() })
const stops = () => f.stops.map((destinationId, i) => ({ destinationId, dayNumber: i + 1 }))
const save = () => run(async () => {
  if (!cur.value) return api('/tour-packages', { method: 'POST', body: { ...core(), slug: f.slug.trim() || undefined, destinations: stops() } })
  await api(`/tour-packages/${cur.value.id}`, { method: 'PATCH', body: core() })
  await api(`/tour-packages/${cur.value.id}/destinations`, { method: 'PUT', body: { destinations: stops() } })
}, 'Saved.')
const addSchedule = () => run(() => api(`/tour-packages/${cur.value!.id}/schedules`, { method: 'POST', body: { ...sch } }), 'Schedule added.')
</script>

<template>
  <section class="card space-y-4">
    <h2 class="text-xl font-extrabold">{{ slug ? `Edit ${cur?.name ?? ''}` : 'New tour package' }}</h2>
    <p v-if="error" role="alert" class="text-red-700">{{ error }}</p>
    <p v-if="msg" role="status">{{ msg }}</p>
    <form class="grid gap-3 sm:grid-cols-2" @submit.prevent="save">
      <label v-if="!slug" class="font-bold">Slug (optional) <input v-model="f.slug" class="input min-h-11" pattern="[a-z0-9]+(-[a-z0-9]+)*"></label>
      <label class="font-bold">Name <input v-model="f.name" required class="input min-h-11"></label>
      <label class="font-bold">Tour type <select v-model="f.tourType" class="input min-h-11"><option>Land Tour</option><option>Island Hopping</option><option>Combined</option></select></label>
      <label class="font-bold sm:col-span-2">Summary <textarea v-model="f.summary" required class="input" /></label>
      <label class="font-bold">Image URL <input v-model="f.imageUrl" required class="input min-h-11"></label>
      <label class="font-bold">Image description <input v-model="f.imageAlt" required class="input min-h-11"></label>
      <label class="font-bold">Days <input v-model.number="f.durationDays" type="number" min="1" class="input min-h-11"></label>
      <label class="font-bold">Price with food (₱) <input v-model.number="f.priceWithFood" type="number" min="0" required class="input min-h-11"></label>
      <label class="font-bold">Price without food (₱) <input v-model.number="f.priceWithoutFood" type="number" min="0" required class="input min-h-11"></label>
      <label class="font-bold">Min group <input v-model.number="f.minGroupSize" type="number" min="1" class="input min-h-11"></label>
      <label class="font-bold">Max group <input v-model.number="f.maxGroupSize" type="number" min="1" required class="input min-h-11"></label>
      <fieldset class="sm:col-span-2"><legend class="font-bold">Stops (checked order = day order)</legend>
        <label v-for="d in places" :key="d.id" class="mr-4 inline-flex min-h-11 items-center gap-2"><input v-model="f.stops" type="checkbox" :value="d.id"> {{ d.name }}</label></fieldset>
      <button class="btn btn-dark min-h-11 sm:col-span-2" :disabled="!f.stops.length">{{ slug ? 'Save changes' : 'Create package' }}</button>
    </form>
    <template v-if="cur">
      <h3 class="font-extrabold">Schedules</h3>
      <ul><li v-for="s in schedules" :key="s.id">{{ s.departureDate }} · {{ s.remainingSlots }} of {{ s.maxSlots }} left</li></ul>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="addSchedule">
        <label>Departure <input v-model="sch.departureDate" type="date" required class="input min-h-11"></label>
        <label>Slots <input v-model.number="sch.maxSlots" type="number" min="1" required class="input min-h-11"></label>
        <label class="flex min-h-11 items-center gap-2"><input v-model="sch.openForJoiners" type="checkbox"> Open to joiners</label>
        <button class="btn btn-ghost min-h-11">Add schedule</button>
      </form>
    </template>
  </section>
</template>
