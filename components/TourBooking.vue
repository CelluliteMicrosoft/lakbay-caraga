<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { TourPackage, TourSchedule } from '~/types/api'
import { peso, todayStr } from '~/utils/format'
const { api } = useApi()
const route = useRoute()
const tour = ref<TourPackage | null>(null)
const schedules = ref<TourSchedule[]>([])
const type = ref<'Solo' | 'Group' | 'Joiner'>('Solo')
const date = ref(String(route.query.date ?? ''))
const guests = ref(1)
const includeFood = ref(false)
const allergies = ref('')
const slots = ref<{ remainingSlots: number; isAvailable: boolean; openForJoiners: boolean } | null>(null)
const error = ref('')
const busy = ref(false)

const min = computed(() => type.value === 'Group' ? Math.max(2, tour.value?.minGroupSize ?? 2) : 1)
const max = computed(() => type.value === 'Solo' ? 1 : Math.min(slots.value?.remainingSlots ?? 0, tour.value?.maxGroupSize ?? 0))
const blocked = computed(() => !slots.value?.isAvailable || (type.value === 'Joiner' && !slots.value.openForJoiners) || max.value < min.value)
const total = computed(() => guests.value * ((includeFood.value ? tour.value?.pricing.foodIncludedPrice : tour.value?.pricing.basePrice) ?? 0))

onMounted(async () => {
  try {
    tour.value = await api<TourPackage>(`/tour-packages/${route.params.id}`)
    schedules.value = await api<TourSchedule[]>(`/tour-packages/${tour.value.id}/schedules`)
    await check()
  } catch (e) { error.value = errorText(e) }
})
async function check() {
  const asked = date.value
  slots.value = null
  if (!tour.value || !asked) return
  try {
    const result = await api<NonNullable<typeof slots.value>>(`/tour-packages/${tour.value.id}/availability`, { query: { visitDate: asked } })
    if (asked === date.value) slots.value = result
  } catch (e) { error.value = errorText(e) }
}
watch(date, () => { error.value = ''; check() })
watch([type, min, max], () => { guests.value = Math.max(min.value, Math.min(guests.value, max.value || min.value)) })

async function submit() {
  if (!tour.value || blocked.value) return
  busy.value = true; error.value = ''
  try {
    // exact CreateBookingDto fields: the backend finds the schedule from visitDate
    await api('/bookings', { method: 'POST', body: { tourPackageId: tour.value.id, bookingType: type.value, visitDate: date.value, guests: guests.value, includeFood: includeFood.value, allergies: allergies.value.trim() || undefined } })
    await navigateTo({ path: '/bookings', query: { new: '1' } })
  } catch (e) { error.value = errorText(e); await check() }
  busy.value = false
}
</script>

<template>
  <section class="mx-auto max-w-xl space-y-4 px-4 py-10">
    <p v-if="error" role="alert" class="card text-red-700">{{ error }}</p>
    <p v-if="!tour && !error" role="status">Loading tour…</p>
    <form v-if="tour" class="card space-y-4" @submit.prevent="submit">
      <h1 class="text-2xl font-extrabold">Book {{ tour.name }}</h1>
      <label class="block font-bold">Booking type
        <select v-model="type" class="input min-h-11"><option>Solo</option><option>Group</option><option>Joiner</option></select>
      </label>
      <label v-if="type === 'Joiner'" class="block font-bold">Departure
        <select v-model="date" required class="input min-h-11">
          <option value="" disabled>Choose a departure</option>
          <option v-for="s in schedules.filter(s => s.openForJoiners && s.status === 'Open')" :key="s.id" :value="s.departureDate">{{ s.departureDate }} ({{ s.remainingSlots }} left)</option>
        </select>
      </label>
      <label v-else class="block font-bold">Visit date <input v-model="date" type="date" :min="todayStr()" required class="input min-h-11"></label>
      <p v-if="slots" role="status" class="text-sm">{{ blocked ? 'Not available for this date and booking type.' : `${slots.remainingSlots} slots left.` }}</p>
      <label v-if="type !== 'Solo'" class="block font-bold">Guests <input v-model.number="guests" type="number" :min="min" :max="max" required class="input min-h-11"></label>
      <label class="flex min-h-11 items-center gap-2"><input v-model="includeFood" type="checkbox"> Include food</label>
      <label class="block font-bold">Allergies or dietary notes <textarea v-model="allergies" maxlength="255" class="input" /></label>
      <p class="font-extrabold">Total: {{ peso(total) }}</p>
      <button class="btn btn-dark min-h-11 w-full" :disabled="busy || blocked">{{ busy ? 'Booking…' : 'Confirm booking' }}</button>
    </form>
  </section>
</template>
