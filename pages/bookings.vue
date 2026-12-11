<script setup lang="ts">
import { errorText } from '~/composables/useApi'
import { useAuth } from '~/composables/useAuth'
import { refOf, useBookings } from '~/composables/useBookings'
import type { Booking, Status } from '~/composables/useBookings'
import { useFeedback } from '~/composables/useFeedback'
import { fmtDate, peso } from '~/utils/format'
import { useApi } from '~/composables/useApi'
definePageMeta({ middleware: 'auth' })
const route = useRoute()
const { user } = useAuth()
const { list, cancel } = useBookings()
const { items, add } = useFeedback()

const mine = ref<Booking[]>([])
const loading = ref(true)
const busy = ref(false)
const active = ref<Booking | null>(null)
const mode = ref<'' | 'cancel' | 'feedback'>('')
const notice = ref(route.query.new ? 'Booking requested! It starts as pending until the tourism desk confirms it.' : '')
const loadError = ref('')
async function load() {
  try { mine.value = await list(); loadError.value = '' } catch (e) { loadError.value = errorText(e) }
  loading.value = false
}
onMounted(load)
const filter = ref<'All' | Status>('All')
const FILTERS = ['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'] as const
const count = (f: string) => f === 'All' ? mine.value.length : mine.value.filter(b => b.status === f).length
const shown = computed(() => mine.value.filter(b => filter.value === 'All' || b.status === filter.value))
const STEP: Record<string, number> = { Pending: 1, Confirmed: 2, Completed: 3 }
const MESSAGE: Record<string, string> = {
  Pending: 'Waiting for the tourism desk to confirm your booking.',
  Confirmed: 'Confirmed. See you there!',
  Completed: 'Visit completed. Thanks for traveling with care.',
  Cancelled: 'This booking was cancelled.'
}
const requested = (b: Booking) => fmtDate(new Date(b.createdAt).toLocaleDateString('en-CA'))
const err = ref('')
const rating = ref(0)
const comment = ref('')
const { api } = useApi()
const photos = ref<Record<string, string>>({})
watch(mine, list => list.forEach(async (b) => {
  const t = b.target
  if (!t || photos.value[t.slug] !== undefined) return
  photos.value[t.slug] = ''
  try { photos.value[t.slug] = (await api<{ imageUrl: string }>(`/${t.type === 'tourPackage' ? 'tour-packages' : 'destinations'}/${t.slug}`)).imageUrl } catch { /* placeholder shows */ }
}))
const sent = (b: Booking) => items.value.some(f => f.bookingRef === refOf(b))

function open(m: 'cancel' | 'feedback', b: Booking) {
  active.value = b; mode.value = m; err.value = ''; rating.value = 0; comment.value = ''
}
function close() { mode.value = ''; active.value = null }

async function doCancel() {
  const b = active.value!
  busy.value = true; err.value = ''
  try {
    await cancel(b.id)
    notice.value = `Booking ${refOf(b)} cancelled.`
    close()
    await load()
  } catch (e) { err.value = errorText(e) }
  busy.value = false
}
function doFeedback() {
  if (rating.value < 1) { err.value = 'Choose a star rating.'; return }
  add({ name: user.value!.name, rating: rating.value, comment: comment.value.trim(), bookingRef: refOf(active.value!) })
  notice.value = 'Thank you for your feedback.'
  close()
}
</script>

<template>
  <section class="bg-teal text-white">
    <div class="mx-auto max-w-4xl px-4 py-10 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-sm font-bold text-lime">Your trips</p>
        <h1 class="text-3xl lg:text-4xl font-extrabold">My bookings</h1>
        <p class="text-white/90">Signed in as {{ user?.name }}.</p>
      </div>
      <NuxtLink to="/destinations" class="btn rounded-full bg-white text-teal">Book another place →</NuxtLink>
    </div>
  </section>

  <div class="mx-auto max-w-4xl px-4 mt-6">
    <p v-if="notice" class="mb-4 rounded-xl bg-soft p-3 font-semibold text-teal" role="status">{{ notice }}</p>

    <div class="flex flex-wrap gap-2" role="group" aria-label="Filter bookings">
      <button v-for="f in FILTERS" :key="f" class="chip" :class="{ 'chip-on': filter === f }" @click="filter = f">{{ f }} ({{ count(f) }})</button>
    </div>

    <p v-if="loading" class="mt-5" role="status">Loading your bookings…</p>
    <p v-else-if="loadError" class="mt-5 text-red-700" role="alert">{{ loadError }}</p>
    <div v-else-if="shown.length" class="mt-5 space-y-4">
      <article v-for="b in shown" :key="b.id" class="card !p-0 overflow-hidden flex flex-col sm:flex-row">
        <img :src="photos[b.target?.slug ?? '']" :alt="b.target?.name ?? 'Booking'" class="h-36 w-full object-cover sm:h-auto sm:w-52 shrink-0">
        <div class="p-5 flex-1">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p class="text-xs font-extrabold uppercase text-teal">{{ refOf(b) }}</p>
              <h2 class="text-lg font-extrabold">{{ b.target?.name }}</h2>
              <p class="text-sm text-muted">{{ b.target?.type === 'tourPackage' ? 'Tour package' : 'Place visit' }}{{ b.includeFood ? ' · With food' : '' }}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <span class="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-bold capitalize">{{ b.bookingType }}</span>
              <span v-if="b.isWalkIn" class="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-bold text-violet-900">Walk-in</span>
              <StatusBadge :status="b.status" />
            </div>
          </div>
          <p class="mt-2 text-sm">{{ fmtDate(b.visitDate) }} · {{ b.guests }} guest{{ b.guests > 1 ? 's' : '' }} · <b>{{ b.pricing.totalAmount === null ? 'Pay on site' : peso(b.pricing.totalAmount) }}</b></p>
          <p class="text-xs text-muted">Requested {{ requested(b) }}</p>
          <p v-if="b.allergies" class="mt-1 text-sm">Allergies: {{ b.allergies }}</p>

          <ol v-if="b.status !== 'Cancelled'" class="mt-3 flex items-center gap-2 text-xs font-bold" aria-label="Booking progress">
            <template v-for="(label, i) in ['Requested', 'Confirmed', 'Completed']" :key="label">
              <li class="flex items-center gap-1" :class="i + 1 <= STEP[b.status] ? 'text-teal' : 'text-muted'">
                <span class="grid h-6 w-6 place-items-center rounded-full" :class="i + 1 <= STEP[b.status] ? 'bg-teal text-white' : 'bg-slate-200 text-slate-700'">{{ i + 1 }}</span>{{ label }}
              </li>
              <li v-if="i < 2" class="h-px w-6 bg-slate-300" aria-hidden="true" />
            </template>
          </ol>
          <p class="mt-2 text-sm">{{ MESSAGE[b.status] }}</p>
          <p v-if="b.cancellationDeadline" class="text-sm text-muted">Cancel before {{ new Date(b.cancellationDeadline).toLocaleString('en-PH') }}</p>
          <div class="mt-3 flex flex-wrap gap-2">
            <button v-if="b.canCancel" class="btn btn-ghost rounded-full !border-red-700 !text-red-700" @click="open('cancel', b)">Cancel booking</button>
            <button v-if="b.status === 'Completed' && !sent(b)" class="btn btn-dark rounded-full" @click="open('feedback', b)">Give feedback</button>
            <span v-if="sent(b)" class="text-sm text-muted self-center">Feedback sent</span>
          </div>
        </div>
      </article>
    </div>
    <div v-else class="mt-5">
      <StatePanel title="No bookings yet.">
        <NuxtLink to="/destinations" class="btn btn-dark rounded-full mt-2">Find a place</NuxtLink>
      </StatePanel>
    </div>

    <BaseModal v-if="mode === 'cancel' && active" title="Cancel this booking?" @close="close">
      <p class="text-sm">{{ active.target?.name }} · {{ fmtDate(active.visitDate) }}</p>
      <p v-if="err" class="mt-2 text-sm text-red-700" role="alert">{{ err }}</p>
      <div class="mt-4 flex gap-2">
        <button class="btn btn-dark flex-1" :disabled="busy" @click="doCancel">Cancel booking</button>
        <button class="btn btn-ghost flex-1" @click="close">Keep booking</button>
      </div>
    </BaseModal>

    <BaseModal v-if="mode === 'feedback' && active" title="How was your visit?" @close="close">
      <form class="space-y-3" @submit.prevent="doFeedback">
        <RatingStars v-model="rating" />
        <p v-if="err" class="text-sm text-red-700" role="alert">{{ err }}</p>
        <FormField id="fc" label="Comment (optional)"><textarea id="fc" v-model="comment" rows="4" class="input" /></FormField>
        <button class="btn btn-lime w-full">Send feedback</button>
      </form>
    </BaseModal>
  </div>
</template>
