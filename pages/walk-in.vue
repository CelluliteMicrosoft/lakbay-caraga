<script setup lang="ts">
definePageMeta({ middleware: 'staff' })
import { errorText } from '~/composables/useApi'
import { STAFF_ROLE, useAuth } from '~/composables/useAuth'
import { refOf, useBookings } from '~/composables/useBookings'
import type { Booking } from '~/composables/useBookings'
import { fmtDate, todayStr } from '~/utils/format'
import { useApi } from '~/composables/useApi'
import type { Destination, PaginatedResponse, TourPackage } from '~/types/api'
const { user } = useAuth()
const { list, createWalkIn } = useBookings()
const staff = computed(() => user.value?.role === STAFF_ROLE)
const { api } = useApi()
const places = ref<Destination[]>([])
const tours = ref<TourPackage[]>([])
const kind = ref<'destination' | 'tour'>('destination')
const targetId = ref<number | null>(null)
const food = ref(false)
const options = computed(() => kind.value === 'tour' ? tours.value : places.value)
watch([kind, places, tours], () => { targetId.value = options.value[0]?.id ?? null })
onMounted(async () => {
  try {
    places.value = (await api<PaginatedResponse<Destination>>('/destinations', { query: { limit: 100 } })).data
    tours.value = (await api<PaginatedResponse<TourPackage>>('/tour-packages', { query: { limit: 100 } })).data
  } catch (e) { error.value = errorText(e) }
})
const name = ref('')
const contact = ref('')
const date = ref(todayStr())
const groupType = ref<'Solo' | 'Group' | 'Joiner'>('Solo')
const groupSize = ref(2)
const error = ref('')
const busy = ref(false)
const done = ref<Booking | null>(null)
const recent = ref<Booking[]>([])
async function load() {
  if (!staff.value) return
  try { recent.value = await list({ isWalkIn: true, limit: 5 }) } catch (e) { error.value = errorText(e) }
}
onMounted(load)
watch(staff, load)

async function submit() {
  error.value = ''; done.value = null
  const guests = groupType.value === 'Group' ? Number(groupSize.value) || 0 : 1
  if (name.value.trim().length < 2) error.value = 'Enter the visitor’s name.'
  else if (!/^(09|\+639)\d{9}$/.test(contact.value.replace(/\s|-/g, ''))) error.value = 'Enter a mobile number like 09123456789.'
  else if (groupType.value === 'Group' && guests < 2) error.value = 'A group needs at least 2 guests.'
  else if (targetId.value === null) error.value = 'Choose a destination or tour.'
  else if (!date.value) error.value = 'Choose a visit date.'
  if (error.value) return
  busy.value = true
  try {
    done.value = await createWalkIn({
      ...(kind.value === 'tour' ? { tourPackageId: targetId.value!, includeFood: food.value } : { destinationId: targetId.value! }), bookingType: groupType.value, visitDate: date.value, guests,
      walkInName: name.value.trim(), walkInContact: contact.value.trim()
    })
    name.value = ''; contact.value = ''; groupType.value = 'Solo'
    await load()
  } catch (e) { error.value = errorText(e) }
  busy.value = false
}
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 mt-8 space-y-6">
    <div>
      <h1 class="text-3xl font-extrabold">Walk-in booking</h1>
      <p class="text-muted">For visitors who arrive without booking online. The tourism desk fills this in for them.</p>
    </div>
    <StatePanel v-if="!staff" title="Staff only">
      <NuxtLink to="/login?next=/walk-in" class="font-bold text-teal underline">Log in with a tourism staff account</NuxtLink>
    </StatePanel>
    <template v-else>
      <StatePanel v-if="done" title="Walk-in recorded" tone="success">Reference <b class="text-ink">{{ refOf(done) }}</b>. Status: {{ done.status }}.</StatePanel>
      <form class="card space-y-4" novalidate @submit.prevent="submit">
        <p v-if="error" class="rounded-xl bg-red-100 p-3 text-sm font-semibold text-red-800" role="alert">{{ error }}</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <FormField id="wname" label="Visitor name"><input id="wname" v-model="name" class="input"></FormField>
          <FormField id="wcontact" label="Contact number"><input id="wcontact" v-model="contact" inputmode="tel" class="input" placeholder="09123456789"></FormField>
        </div>
        <fieldset>
          <legend class="text-sm font-semibold mb-1">Booking for</legend>
          <div class="flex gap-4"><label class="flex items-center gap-2"><input v-model="kind" type="radio" value="destination"> Destination visit</label><label class="flex items-center gap-2"><input v-model="kind" type="radio" value="tour"> Tour package</label></div>
        </fieldset>
        <FormField id="wdest" :label="kind === 'tour' ? 'Tour package' : 'Destination'">
          <select id="wdest" v-model="targetId" class="input"><option v-for="x in options" :key="x.id" :value="x.id">{{ x.name }}</option></select>
        </FormField>
        <label v-if="kind === 'tour'" class="flex items-center gap-2"><input v-model="food" type="checkbox"> Include food</label>
        <fieldset>
          <legend class="text-sm font-semibold mb-1">Visitor type</legend>
          <div class="flex gap-4">
            <label class="flex items-center gap-2"><input v-model="groupType" type="radio" value="Solo"> Solo</label>
            <label class="flex items-center gap-2"><input v-model="groupType" type="radio" value="Group"> Group</label>
            <label v-if="kind === 'tour'" class="flex items-center gap-2"><input v-model="groupType" type="radio" value="Joiner"> Joiner</label>
          </div>
        </fieldset>
        <FormField v-if="groupType === 'Group'" id="wg" label="Number of guests"><input id="wg" v-model.number="groupSize" type="number" min="2" class="input"></FormField>
        <FormField id="wdate" label="Visit date"><input id="wdate" v-model="date" type="date" :min="todayStr()" class="input"></FormField>
        <button class="btn btn-lime" :disabled="busy">Record walk-in</button>
      </form>
      <div>
        <h2 class="font-extrabold">Recent walk-ins</h2>
        <ul v-if="recent.length" class="mt-2 space-y-2">
          <li v-for="b in recent" :key="b.id" class="card !py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span><b>{{ refOf(b) }}</b> · {{ b.walkIn?.name }} · {{ b.target?.name }} · {{ fmtDate(b.visitDate) }} · {{ b.guests }} guest(s)</span>
            <StatusBadge :status="b.status" />
          </li>
        </ul>
        <p v-else class="mt-2 text-sm text-muted">No walk-ins recorded yet.</p>
      </div>
    </template>
  </div>
</template>
