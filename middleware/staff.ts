import { STAFF_ROLE, useAuth } from '~/composables/useAuth'

export default defineNuxtRouteMiddleware(to => {
  const { user } = useAuth()
  if (!user.value) return navigateTo({ path: '/login', query: { next: to.fullPath } })
  if (user.value.role !== STAFF_ROLE) return navigateTo('/')
})
