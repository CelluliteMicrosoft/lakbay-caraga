<script setup lang="ts">
import type { Status } from '~/composables/useBookings'
const props = defineProps<{ status: Status }>()
const tone: Record<Status, string> = {
  Pending: 'bg-amber-100 text-amber-900',
  Confirmed: 'bg-soft text-teal',
  Completed: 'bg-slate-200 text-slate-800',
  Cancelled: 'bg-red-100 text-red-800'
}
</script>

<template>
  <span class="rounded-full px-2.5 py-1 text-xs font-bold" :class="tone[props.status]">{{ status }}</span>
</template>
