<script setup lang="ts">
const model = defineModel<number>({ default: 0 })
</script>

<template>
  <div role="radiogroup" aria-label="Rating" class="flex gap-1">
    <button v-for="n in 5" :key="n" type="button" role="radio" :aria-checked="model === n"
      :aria-label="`${n} star${n > 1 ? 's' : ''}`" class="text-3xl leading-none cursor-pointer"
      :class="n <= model ? 'text-amber-600' : 'text-slate-500'" @click="model = n">★</button>
  </div>
</template>
