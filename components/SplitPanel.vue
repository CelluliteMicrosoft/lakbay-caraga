<template>
  <div class="mx-auto max-w-5xl px-4 mt-10">
    <div class="grid overflow-hidden rounded-3xl border border-ink/10 bg-white lg:grid-cols-2">
      <div class="bg-teal p-8 text-white lg:p-12"><slot name="left" /></div>
      <div class="p-8 lg:p-12"><slot /></div>
    </div>
  </div>
</template>
