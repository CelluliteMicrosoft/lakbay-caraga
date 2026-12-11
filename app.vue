<template>
  <div class="min-h-screen flex flex-col">
    <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-lime focus:px-3 focus:py-2 font-bold">Skip to content</a>
    <AppHeader />
    <main id="main" class="flex-1"><NuxtPage /></main>
    <footer class="bg-deep text-white mt-16">
      <div class="mx-auto max-w-6xl px-4 py-8 flex flex-wrap items-center justify-between gap-4 text-sm">
        <div>
          <p class="font-extrabold text-lg">Lakbay Caraga</p>
          <p class="text-white/80">Travel deeper. Tread lighter.</p>
        </div>
        <nav class="flex flex-wrap gap-4" aria-label="Footer">
          <NuxtLink to="/about" class="hover:underline">Our story</NuxtLink>
          <NuxtLink to="/contact" class="hover:underline">Contact</NuxtLink>
          <NuxtLink to="/walk-in" class="hover:underline">Walk-in</NuxtLink>
          <NuxtLink to="/feedback" class="hover:underline">Feedback</NuxtLink>
        </nav>
        <p class="text-xs text-white/70">Prototype imagery is a placeholder</p>
      </div>
    </footer>
  </div>
</template>
