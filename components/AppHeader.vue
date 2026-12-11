<script setup lang="ts">
import { STAFF_ROLE, useAuth } from '~/composables/useAuth'
import { useTrip } from '~/composables/useTrip'
import { peso } from '~/utils/format'
const { user, logOut } = useAuth()
const { stops } = useTrip()
const route = useRoute()
const open = ref(false)
watch(() => route.fullPath, () => { open.value = false })
const links = [
  { to: '/', label: 'Home' },
  { to: '/destinations', label: 'Destinations' },
  { to: '/map', label: 'Map' },
  { to: '/tours', label: 'Tours' },
  { to: '/saved', label: 'Saved' },
  { to: '/itinerary', label: 'Itinerary' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' }
]
// Destination details and Search results also highlight "Destinations"
const active = (to: string) =>
  to === '/' ? route.path === '/'
    : route.path.startsWith(to) || (to === '/destinations' && route.path.startsWith('/search'))
const budgetText = computed(() => user.value?.budget ? `${peso(user.value.budget.min)} – ${peso(user.value.budget.max)}` : '')
function out() { logOut(); navigateTo('/') }
</script>

<template>
  <header class="bg-teal text-white sticky top-0 z-40">
    <div class="mx-auto max-w-6xl px-4 h-20 flex items-center justify-between gap-4">
      <NuxtLink to="/" class="flex items-center gap-3" aria-label="Lakbay Caraga home">
        <span class="grid h-10 w-10 place-items-center rounded-full bg-lime text-ink">
          <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" fill="currentColor" />
          </svg>
        </span>
        <span class="leading-none">
          <span class="block text-lg font-extrabold">Lakbay</span>
          <span class="block text-[10px] font-extrabold tracking-widest text-lime">CARAGA</span>
        </span>
      </NuxtLink>

      <nav class="hidden lg:flex items-center gap-1" aria-label="Main">
        <NuxtLink v-for="l in links" :key="l.to" :to="l.to"
          class="px-3 py-2 rounded-full text-sm font-semibold hover:bg-white/10"
          :class="active(l.to) ? 'bg-white/15 underline decoration-lime decoration-2 underline-offset-8' : ''">
          {{ l.label }}
          <span v-if="l.to === '/itinerary' && stops.length" class="ml-1 rounded-full bg-lime px-1.5 text-xs text-ink">{{ stops.length }}</span>
        </NuxtLink>
      </nav>

      <div class="hidden lg:flex items-center gap-2">
        <NuxtLink to="/search" class="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Search">
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        </NuxtLink>
        <template v-if="user">
          <span v-if="budgetText" class="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold whitespace-nowrap">Budget {{ budgetText }}</span>
          <NuxtLink to="/bookings" class="px-3 py-2 text-sm font-semibold hover:bg-white/10 rounded-full whitespace-nowrap">My bookings</NuxtLink>
          <NuxtLink v-if="user.role === STAFF_ROLE" to="/staff" class="px-3 py-2 text-sm font-semibold hover:bg-white/10 rounded-full whitespace-nowrap">Staff Dashboard</NuxtLink>
          <NuxtLink v-if="user.role === STAFF_ROLE" to="/walk-in" class="px-3 py-2 text-sm font-semibold hover:bg-white/10 rounded-full whitespace-nowrap">Walk-in</NuxtLink>
          <button class="btn bg-white text-teal hover:bg-soft rounded-full whitespace-nowrap" @click="out">Log out</button>
        </template>
        <template v-else>
          <NuxtLink to="/login" class="px-3 py-2 text-sm font-semibold hover:bg-white/10 rounded-full whitespace-nowrap">Log in</NuxtLink>
          <NuxtLink to="/signup" class="btn btn-lime rounded-full whitespace-nowrap">Sign up</NuxtLink>
        </template>
      </div>

      <button class="lg:hidden btn bg-white/10 rounded-full" :aria-expanded="open" aria-controls="mobile-menu" @click="open = !open">Menu</button>
    </div>

    <div v-if="open" id="mobile-menu" class="lg:hidden border-t border-white/10 px-4 py-3 flex flex-col gap-1">
      <NuxtLink v-for="l in links" :key="l.to" :to="l.to" class="px-3 py-2 rounded-xl font-semibold hover:bg-white/10" :class="active(l.to) ? 'bg-white/15' : ''">{{ l.label }}</NuxtLink>
      <NuxtLink to="/search" class="px-3 py-2 rounded-xl font-semibold hover:bg-white/10">Search</NuxtLink>
      <template v-if="user">
        <NuxtLink to="/bookings" class="px-3 py-2 rounded-xl font-semibold hover:bg-white/10">My bookings</NuxtLink>
        <NuxtLink v-if="user.role === STAFF_ROLE" to="/staff" class="px-3 py-2 rounded-xl font-semibold hover:bg-white/10">Staff Dashboard</NuxtLink>
        <NuxtLink v-if="user.role === STAFF_ROLE" to="/walk-in" class="px-3 py-2 rounded-xl font-semibold hover:bg-white/10">Walk-in</NuxtLink>
        <button class="px-3 py-2 rounded-xl font-semibold text-left hover:bg-white/10" @click="out">Log out</button>
      </template>
      <template v-else>
        <NuxtLink to="/login" class="px-3 py-2 rounded-xl font-semibold hover:bg-white/10">Log in</NuxtLink>
        <NuxtLink to="/signup" class="btn btn-lime mt-1">Sign up</NuxtLink>
      </template>
    </div>
  </header>
</template>