<script setup lang="ts">
import { useAuth } from '~/composables/useAuth'
import { useFeedback } from '~/composables/useFeedback'
const { user } = useAuth()
const { items, add } = useFeedback()
const name = ref(user.value?.name ?? '')
const rating = ref(0)
const comment = ref('')
const error = ref('')
const sent = ref(false)
function submit() {
  sent.value = false
  if (rating.value < 1) { error.value = 'Choose a star rating.'; return }
  error.value = ''
  add({ name: name.value.trim() || 'Anonymous', rating: rating.value, comment: comment.value.trim() })
  rating.value = 0; comment.value = ''; sent.value = true
}
</script>

<template>
  <div class="mx-auto max-w-xl px-4 mt-10">
    <h1 class="text-3xl font-extrabold">Tell us how Lakbay Caraga is working</h1>
    <StatePanel v-if="sent" title="Thank you for your feedback" tone="success" class="mt-5">It helps us improve the system.</StatePanel>
    <form class="card mt-5 space-y-4" novalidate @submit.prevent="submit">
      <FormField id="fn" label="Name (optional)"><input id="fn" v-model="name" class="input"></FormField>
      <div><p class="text-sm font-semibold mb-1">Overall rating</p><RatingStars v-model="rating" /><p v-if="error" class="text-sm text-red-700 mt-1" role="alert">{{ error }}</p></div>
      <FormField id="fm" label="Comment (optional)"><textarea id="fm" v-model="comment" rows="4" class="input" /></FormField>
      <button class="btn btn-lime">Send feedback</button>
    </form>

    <h2 class="mt-8 font-extrabold">Recent feedback</h2>
    <ul v-if="items.length" class="mt-2 space-y-2">
      <li v-for="f in items.slice(0, 5)" :key="f.id" class="card !py-3 text-sm">
        <b>{{ f.name }}</b> · {{ '★'.repeat(f.rating) }}<span v-if="f.comment"> · {{ f.comment }}</span>
      </li>
    </ul>
    <p v-else class="mt-2 text-sm text-muted">No feedback yet. Be the first to share.</p>
  </div>
</template>
