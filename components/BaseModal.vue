<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
function onKey(e: KeyboardEvent) { if (e.key === 'Escape') emit('close') }
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4" @click.self="emit('close')">
    <div class="card w-full max-w-md" role="dialog" aria-modal="true" :aria-label="title">
      <div class="flex items-start justify-between gap-4 mb-3">
        <h2 class="text-xl font-extrabold">{{ title }}</h2>
        <button class="btn btn-ghost !py-1" @click="emit('close')">Close</button>
      </div>
      <slot />
    </div>
  </div>
</template>
