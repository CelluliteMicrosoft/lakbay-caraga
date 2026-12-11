<script setup lang="ts">
defineProps<{ title: string; tone?: 'empty' | 'error' | 'success' }>()
</script>

<template>
  <div class="card text-center py-10" :class="{ 'border-red-300': tone === 'error', 'border-teal': tone === 'success' }" :role="tone === 'error' ? 'alert' : 'status'">
    <h2 class="text-lg font-extrabold">{{ title }}</h2>
    <div class="text-muted mt-1"><slot /></div>
  </div>
</template>
