<script setup lang="ts">
import type { BudgetRangeValue } from '~/composables/useBudgetRange'
defineProps<{ description: string }>()
const emit = defineEmits<{ apply: [budget: BudgetRangeValue]; reset: [] }>()
const budget_min = ref<number | string>('')
const budget_max = ref<number | string>('')
const budget_error = ref('')
function budget_apply() {
  const min = Number(budget_min.value), max = Number(budget_max.value)
  budget_error.value = budget_min.value === '' || budget_max.value === '' ? 'Please enter both budget amounts.' :
    !Number.isFinite(min) || !Number.isFinite(max) ? 'Please enter valid amounts.' :
    min < 0 || max < 0 ? 'Budget cannot be negative.' :
    min >= max ? 'Minimum budget must be lower than maximum budget.' : ''
  if (!budget_error.value) emit('apply', { min, max })
}
function budget_reset() {
  budget_min.value = ''; budget_max.value = ''; budget_error.value = ''; emit('reset')
}
</script>
<template>
  <form class="card mb-5 flex flex-wrap items-end gap-3" novalidate @submit.prevent="budget_apply">
    <div class="w-full"><h2 class="font-extrabold">Budget Range</h2><p class="text-sm text-muted">{{ description }}</p></div>
    <label class="grow font-bold">Minimum Budget (₱)<input v-model.number="budget_min" type="number" min="0" step="0.01" required placeholder="1500" class="input min-h-11"></label>
    <label class="grow font-bold">Maximum Budget (₱)<input v-model.number="budget_max" type="number" min="0" step="0.01" required placeholder="5000" class="input min-h-11"></label>
    <button type="submit" class="btn btn-dark min-h-11">Apply Budget</button>
    <button type="button" class="btn btn-ghost min-h-11" @click="budget_reset">Reset Budget</button>
    <p v-if="budget_error" role="alert" class="w-full text-sm text-red-700">{{ budget_error }}</p>
  </form>
</template>
