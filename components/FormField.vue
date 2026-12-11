<script setup lang="ts">
defineProps<{ label: string; id: string; error?: string; hint?: string }>()
</script>

<template>
  <div>
    <label :for="id" class="block text-sm font-semibold mb-1">{{ label }}</label>
    <slot />
    <p v-if="hint && !error" :id="id + '-hint'" class="text-sm text-muted mt-1">{{ hint }}</p>
    <p v-if="error" :id="id + '-error'" class="text-sm text-red-700 mt-1" role="alert">{{ error }}</p>
  </div>
</template>
