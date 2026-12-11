<script setup lang="ts">
definePageMeta({ middleware: 'auth' })
const route = useRoute()
</script>

<template>
  <div><TourBooking v-if="route.query.type === 'tour'" /><VisitBooking v-else /></div>
</template>
