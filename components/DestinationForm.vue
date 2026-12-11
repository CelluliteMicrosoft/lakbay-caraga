<script setup lang="ts">
import { errorText, useApi } from '~/composables/useApi'
import type { Category, Destination, Municipality } from '~/types/api'
const props = defineProps<{ slug: string | null }>()
const emit = defineEmits<{ saved: [] }>()
const { api } = useApi()
const towns = ref<Municipality[]>([])
const cats = ref<Category[]>([])
const f = reactive({ slug: '', municipalityId: 0, name: '', summary: '', bestTime: '', gettingThere: '', imageUrl: '', imageAlt: '', capacity: 100, latitude: '', longitude: '', categoryIds: [] as number[], status: 'active' })
const hours = ref('')
const fee = reactive({ label: '', amountPhp: 0 })
const tip = reactive({ kind: 'tip', text: '' })
const cur = ref<Destination | null>(null)
const msg = ref('')
const error = ref('')
const num = (v: string) => v.trim() === '' ? undefined : Number(v)

async function load() {
  if (!props.slug) return
  cur.value = await api<Destination>(`/destinations/${props.slug}`)
  const d = cur.value
  Object.assign(f, { name: d.name, summary: d.summary, bestTime: d.bestTime ?? '', gettingThere: d.gettingThere ?? '', imageUrl: d.imageUrl, imageAlt: d.imageAlt, status: d.status ?? 'active', capacity: d.capacity, latitude: d.latitude?.toString() ?? '', longitude: d.longitude?.toString() ?? '', categoryIds: d.categories.map(c => c.id), municipalityId: towns.value.find(t => t.name === d.municipality)?.id ?? 0 })
  hours.value = (d.openingHours ?? []).map(h => `${h.days} | ${h.opensCloses}`).join('\n')
}
onMounted(async () => {
  try { [towns.value, cats.value] = await Promise.all([api<Municipality[]>('/municipalities'), api<Category[]>('/categories')]); await load() }
  catch (e) { error.value = errorText(e) }
})

const run = async (job: () => Promise<unknown>, ok: string) => {
  error.value = msg.value = ''
  try { await job(); msg.value = ok; if (props.slug) await load(); emit('saved') } catch (e) { error.value = errorText(e) }
}
const core = () => ({ municipalityId: f.municipalityId, name: f.name.trim(), summary: f.summary.trim(), bestTime: f.bestTime.trim() || undefined, gettingThere: f.gettingThere.trim() || undefined, imageUrl: f.imageUrl.trim(), imageAlt: f.imageAlt.trim(), capacity: f.capacity, latitude: num(f.latitude), longitude: num(f.longitude) })
const save = () => run(async () => {
  if (!cur.value) return api('/destinations', { method: 'POST', body: { ...core(), slug: f.slug.trim() || undefined, categoryIds: f.categoryIds } })
  await api(`/destinations/${cur.value.id}`, { method: 'PATCH', body: { ...core(), status: f.status } })
  await api(`/destinations/${cur.value.id}/categories`, { method: 'PUT', body: { categoryIds: f.categoryIds } })
}, 'Saved.')
const saveHours = () => run(() => api(`/destinations/${cur.value!.id}/hours`, { method: 'PUT', body: { hours: hours.value.split('\n').filter(l => l.includes('|')).map((l) => { const [days, opensCloses] = l.split('|'); return { days: days!.trim(), opensCloses: opensCloses!.trim() } }) } }), 'Hours saved.')
const addFee = () => run(() => api(`/destinations/${cur.value!.id}/fees`, { method: 'POST', body: { label: fee.label.trim(), amountPhp: fee.amountPhp } }), 'Fee added.')
const editFee = (id: number, label: string, amountPhp: number) => run(() => api(`/destinations/${cur.value!.id}/fees/${id}`, { method: 'PATCH', body: { label, amountPhp } }), 'Fee updated.')
const addTip = () => run(() => api(`/destinations/${cur.value!.id}/highlights`, { method: 'POST', body: { kind: tip.kind, text: tip.text.trim() } }), 'Added.')
</script>

<template>
  <section class="card space-y-4">
    <h2 class="text-xl font-extrabold">{{ slug ? `Edit ${cur?.name ?? ''}` : 'New destination' }}</h2>
    <p v-if="error" role="alert" class="text-red-700">{{ error }}</p>
    <p v-if="msg" role="status">{{ msg }}</p>
    <form class="grid gap-3 sm:grid-cols-2" @submit.prevent="save">
      <label v-if="!slug" class="font-bold">Slug (optional) <input v-model="f.slug" class="input min-h-11" pattern="[a-z0-9]+(-[a-z0-9]+)*"></label>
      <label class="font-bold">Name <input v-model="f.name" required class="input min-h-11"></label>
      <label class="font-bold">Municipality <select v-model.number="f.municipalityId" required class="input min-h-11"><option :value="0" disabled>Choose</option><option v-for="t in towns" :key="t.id" :value="t.id">{{ t.name }}, {{ t.provinceName }}</option></select></label>
      <label class="font-bold sm:col-span-2">Summary <textarea v-model="f.summary" required class="input" /></label>
      <label class="font-bold">Image URL <input v-model="f.imageUrl" required class="input min-h-11"></label>
      <label class="font-bold">Image description <input v-model="f.imageAlt" required class="input min-h-11"></label>
      <label class="font-bold">Best time <input v-model="f.bestTime" class="input min-h-11"></label>
      <label class="font-bold">Getting there <input v-model="f.gettingThere" class="input min-h-11"></label>
      <label class="font-bold">Daily capacity <input v-model.number="f.capacity" type="number" min="1" class="input min-h-11"></label>
      <label class="font-bold">Latitude <input v-model="f.latitude" type="number" step="any" class="input min-h-11"></label>
      <label class="font-bold">Longitude <input v-model="f.longitude" type="number" step="any" class="input min-h-11"></label>
      <label v-if="slug" class="font-bold">Status <select v-model="f.status" class="input min-h-11"><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
      <fieldset class="sm:col-span-2"><legend class="font-bold">Categories</legend>
        <label v-for="c in cats" :key="c.id" class="mr-4 inline-flex min-h-11 items-center gap-2"><input v-model="f.categoryIds" type="checkbox" :value="c.id"> {{ c.name }}</label></fieldset>
      <button class="btn btn-dark min-h-11 sm:col-span-2">{{ slug ? 'Save changes' : 'Create destination' }}</button>
    </form>
    <template v-if="cur">
      <h3 class="font-extrabold">Entrance fees</h3>
      <div v-for="x in cur.fees" :key="x.id" class="flex flex-wrap items-end gap-2">
        <label class="grow">Label <input :value="x.label" class="input min-h-11" @change="editFee(x.id, ($event.target as HTMLInputElement).value, x.amountPhp)"></label>
        <label>₱ <input :value="x.amountPhp" type="number" min="0" class="input min-h-11" @change="editFee(x.id, x.label, Number(($event.target as HTMLInputElement).value))"></label>
        <button class="btn btn-ghost min-h-11" @click="run(() => api(`/destinations/${cur!.id}/fees/${x.id}`, { method: 'DELETE' }), 'Fee removed.')">Delete</button>
      </div>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="addFee"><label class="grow">New fee label <input v-model="fee.label" required class="input min-h-11"></label><label>₱ <input v-model.number="fee.amountPhp" type="number" min="0" required class="input min-h-11"></label><button class="btn btn-ghost min-h-11">Add fee</button></form>
      <h3 class="font-extrabold">Opening hours</h3>
      <form class="space-y-2" @submit.prevent="saveHours"><label class="block">One per line: Days | Hours <textarea v-model="hours" rows="4" class="input" /></label><button class="btn btn-ghost min-h-11">Save hours</button></form>
      <h3 class="font-extrabold">Highlights and tips</h3>
      <div v-for="t in cur.highlightTips" :key="t.id" class="flex items-center justify-between gap-2"><span><b class="capitalize">{{ t.kind }}:</b> {{ t.text }}</span><button class="btn btn-ghost min-h-11" @click="run(() => api(`/destinations/${cur!.id}/highlights/${t.id}`, { method: 'DELETE' }), 'Removed.')">Delete</button></div>
      <form class="flex flex-wrap items-end gap-2" @submit.prevent="addTip"><label>Kind <select v-model="tip.kind" class="input min-h-11"><option>highlight</option><option>tip</option></select></label><label class="grow">Text <input v-model="tip.text" required class="input min-h-11"></label><button class="btn btn-ghost min-h-11">Add</button></form>
    </template>
  </section>
</template>
