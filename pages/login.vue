<script setup lang="ts">
import { useAuth } from '~/composables/useAuth'
const { logIn } = useAuth()
const route = useRoute()
const email = ref('')
const password = ref('')
const error = ref('')
async function submit() {
  error.value = await logIn(email.value, password.value)
  if (error.value) return
  navigateTo(String(route.query.next || '/destinations'))
}
</script>

<template>
  <SplitPanel>
    <template #left>
      <span class="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">Lakbay Caraga</span>
      <h1 class="mt-4 text-4xl font-extrabold">Welcome back.</h1>
      <p class="mt-3 text-white/90">Log in to book your trips and check on your booking status.</p>
    </template>
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <h2 class="text-2xl font-extrabold">Log in</h2>
      <p v-if="error" class="rounded-xl bg-red-100 p-3 text-sm font-semibold text-red-800" role="alert">{{ error }}</p>
      <FormField id="email" label="Email"><input id="email" v-model="email" type="email" class="input" autocomplete="email"></FormField>
      <FormField id="pw" label="Password"><input id="pw" v-model="password" type="password" class="input" autocomplete="current-password"></FormField>
      <button class="btn btn-lime rounded-full w-full">Log in</button>
      <p class="text-sm text-center">New to Lakbay Caraga? <NuxtLink to="/signup" class="font-bold text-teal underline">Create an account</NuxtLink></p>
    </form>
  </SplitPanel>
</template>
