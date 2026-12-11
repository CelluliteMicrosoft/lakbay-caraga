<script setup lang="ts">
import { usePersisted } from '~/composables/usePersisted'
const form = reactive({ name: '', email: '', topic: 'Trip planning', message: '' })
const errors = reactive<Record<string, string>>({})
const sent = ref('')
const messages = usePersisted<{ name: string; email: string; message: string; createdAt: number }[]>('lc2:contact', () => [])
function submit() {
  Object.keys(errors).forEach(k => delete errors[k])
  if (!form.name.trim()) errors.name = 'Enter your name.'
  if (!/^\S+@\S+\.\S+$/.test(form.email)) errors.email = 'Enter a valid email, like you@example.com.'
  if (form.message.trim().length < 10) errors.message = 'Write at least 10 characters so we can help.'
  if (Object.keys(errors).length) return
  messages.value.unshift({ name: form.name.trim(), email: form.email.trim(), message: form.message.trim(), createdAt: Date.now() })
  sent.value = form.name.trim().split(' ')[0]
}
function again() { sent.value = ''; form.name = ''; form.email = ''; form.message = '' }
</script>

<template>
  <div>
    <h1 class="mx-auto max-w-5xl px-4 pt-10 text-3xl lg:text-4xl font-extrabold">Let’s make your Caraga journey count.</h1>
    <SplitPanel>
      <template #left>
        <h2 class="text-2xl font-extrabold">We’re here to help.</h2>
        <address class="mt-4 space-y-2 not-italic text-white/90">
          <p>Lakbay Caraga Tourism Desk<br>Butuan City, Philippines</p>
          <p>hello@lakbaycaraga.ph</p>
          <p>+63 85 555 0148</p>
          <p>Mon–Sat 8:00 AM–5:00 PM</p>
        </address>
        <p class="mt-4 flex gap-2 text-sm font-semibold"><span class="rounded-full bg-white/15 px-3 py-1">Instagram</span><span class="rounded-full bg-white/15 px-3 py-1">Facebook</span></p>
      </template>

      <div v-if="sent" class="text-center py-10" role="status">
        <span class="mx-auto grid h-14 w-14 place-items-center rounded-full bg-lime text-2xl text-ink">✓</span>
        <h2 class="mt-4 text-2xl font-extrabold">Salamat, {{ sent }}!</h2>
        <p class="text-muted">We will reply to your email soon.</p>
        <button class="btn btn-dark rounded-full mt-5" @click="again">Send another message</button>
      </div>
      <form v-else class="space-y-4" novalidate @submit.prevent="submit">
        <FormField id="cn" label="Name" :error="errors.name"><input id="cn" v-model="form.name" class="input" :aria-invalid="!!errors.name"></FormField>
        <FormField id="ce" label="Email" :error="errors.email"><input id="ce" v-model="form.email" type="email" class="input" :aria-invalid="!!errors.email"></FormField>
        <FormField id="ct" label="I’m interested in">
          <select id="ct" v-model="form.topic" class="input"><option>Trip planning</option><option>Local guides</option><option>Culture &amp; heritage</option><option>Responsible travel</option></select>
        </FormField>
        <FormField id="cm" label="Message" :error="errors.message"><textarea id="cm" v-model="form.message" rows="5" class="input" :aria-invalid="!!errors.message" /></FormField>
        <button class="btn btn-lime rounded-full">Send message →</button>
      </form>
    </SplitPanel>
  </div>
</template>
