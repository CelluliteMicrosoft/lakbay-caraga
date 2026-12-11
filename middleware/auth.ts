import { useAuth } from '~/composables/useAuth'

export default defineNuxtRouteMiddleware(to => {
  const { user } = useAuth()
  if (!user.value) return navigateTo({ path: '/login', query: { next: to.fullPath } })
})
