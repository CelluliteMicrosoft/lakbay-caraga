import { useApi } from '~/composables/useApi'
import type { User } from '~/types/api'

// Refresh the stored user (name, role) on startup. useApi handles an expired token.
export default defineNuxtPlugin(async () => {
  const { api, session, save } = useApi()
  if (!session.value) return
  try {
    const { id, name, email, role } = await api<User>('/users/me')
    if (session.value) save({ ...session.value, user: { id, name, email, role } })
  } catch { /* offline: keep the stored user; the API still checks every request */ }
})
