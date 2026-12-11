<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { Destination } from '~/types/api'
import { todayStr } from '~/utils/format'
const { api } = useApi()
const route = useRoute()
const d = ref<Destination | null>(null)
const type = ref<'Solo' | 'Group'>('Solo')
const size = ref(2)
const date = ref('')
const allergies = ref('')
const error = ref('')
const busy = ref(false)
onMounted(async () => {
  try { d.value = await api<Destination>(`/destinations/${route.params.id}`) }
  catch (e) { error.value = errorText(e) }
})
async function submit() {
  if (!d.value) return
  busy.value = true; error.value = ''
  try {
    await api('/bookings', { method: 'POST', body: { destinationId: d.value.id, bookingType: type.value, visitDate: date.value, guests: type.value === 'Solo' ? 1 : size.value, allergies: allergies.value.trim() || undefined } })
    await navigateTo({ path: '/bookings', query: { new: '1' } })
  } catch (e) { error.value = errorText(e) }
  busy.value = false
}
</script>

<template>
  <section class="mx-auto max-w-xl space-y-4 px-4 py-10">
    <p v-if="error" role="alert" class="card text-red-700">{{ error }}</p>
    <p v-if="!d && !error" role="status">Loading…</p>
    <form v-if="d" class="card space-y-4" @submit.prevent="submit">
      <h1 class="text-2xl font-extrabold">Book a visit: {{ d.name }}</h1>
      <label class="block font-bold">Booking type <select v-model="type" class="input min-h-11"><option>Solo</option><option>Group</option></select></label>
      <label v-if="type === 'Group'" class="block font-bold">Guests <input v-model.number="size" type="number" min="2" :max="d.capacity" required class="input min-h-11"></label>
      <label class="block font-bold">Visit date <input v-model="date" type="date" :min="todayStr()" required class="input min-h-11"></label>
      <label class="block font-bold">Allergies or dietary notes <textarea v-model="allergies" maxlength="255" class="input" /></label>
      <button class="btn btn-dark min-h-11 w-full" :disabled="busy">{{ busy ? 'Booking…' : 'Confirm booking' }}</button>
    </form>
  </section>
</template>
