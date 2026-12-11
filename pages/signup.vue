<script setup lang="ts">
import { useAuth } from '~/composables/useAuth'
const { signUp } = useAuth()
const name = ref('')
const email = ref('')
const password = ref('')
const confirm = ref('')
const errors = ref<Record<string, string>>({})
const perks = ['Request a booking in a few taps', 'Track the status of every booking', 'Keep your trips in one place']
async function submit() {
  errors.value = await signUp(name.value, email.value, password.value, confirm.value)
  if (!Object.keys(errors.value).length) navigateTo('/destinations')
}
</script>

<template>
  <SplitPanel>
    <template #left>
      <span class="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">Lakbay Caraga</span>
      <h1 class="mt-4 text-4xl font-extrabold">Start your Caraga journey.</h1>
      <p class="mt-3 text-white/90">Create a free account to request bookings and follow their status.</p>
      <ul class="mt-5 space-y-2"><li v-for="p in perks" :key="p" class="flex gap-2"><span class="text-lime">✓</span>{{ p }}</li></ul>
    </template>
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <h2 class="text-2xl font-extrabold">Create your account</h2>
      <p v-if="errors.form" class="rounded-xl bg-red-100 p-3 text-sm font-semibold text-red-800" role="alert">{{ errors.form }}</p>
      <FormField id="name" label="Name" :error="errors.name"><input id="name" v-model="name" class="input" autocomplete="name"></FormField>
      <FormField id="email" label="Email" :error="errors.email"><input id="email" v-model="email" type="email" class="input" autocomplete="email"></FormField>
      <div class="grid gap-4 sm:grid-cols-2">
        <FormField id="pw" label="Password" :error="errors.password" hint="8+ characters, with a letter and a number"><input id="pw" v-model="password" type="password" class="input" autocomplete="new-password"></FormField>
        <FormField id="pw2" label="Confirm password" :error="errors.confirm"><input id="pw2" v-model="confirm" type="password" class="input" autocomplete="new-password"></FormField>
      </div>
      <button class="btn btn-lime rounded-full w-full">Sign up</button>
      <p class="text-sm text-center">Already have an account? <NuxtLink to="/login" class="font-bold text-teal underline">Log in</NuxtLink></p>
    </form>
  </SplitPanel>
</template>
