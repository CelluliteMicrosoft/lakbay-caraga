import { errorText, useApi } from '~/composables/useApi'
import type { Session } from '~/composables/useApi'
import { usePersisted } from '~/composables/usePersisted'
import type { Budget } from '~/utils/pricing'

export const STAFF_ROLE = 'Tourism Staff / Admin'

export function useAuth() {
  const { api, session, save } = useApi()
  // The backend has no budget field yet, so the budget stays in this browser.
  const budgets = usePersisted<Record<string, Budget>>('lc3:budgets', () => ({}))
  const user = computed(() =>
    session.value ? { ...session.value.user, budget: budgets.value[session.value.user.id] } : null)

  /** Returns '' on success, otherwise the message to show. */
  async function logIn(email: string, password: string) {
    try {
      save(await api<Session>('/auth/login', { method: 'POST', body: { email: email.trim(), password } }))
      return ''
    } catch (e) { return errorText(e) }
  }

  async function signUp(name: string, email: string, password: string, confirm: string) {
    const e: Record<string, string> = {}
    if (name.trim().length < 2) e.name = 'Enter your name.'
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = 'Enter a valid email, like you@example.com.'
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) e.password = 'Use 8+ characters with a letter and a number.'
    if (confirm !== password) e.confirm = 'Passwords do not match.'
    if (Object.keys(e).length) return e
    try {
      await api('/auth/register', { method: 'POST', body: { name: name.trim(), email: email.trim(), password } })
    } catch (err: any) {
      return { [err?.status === 409 ? 'email' : 'form']: errorText(err) } as Record<string, string>
    }
    const failed = await logIn(email, password)
    if (failed) e.form = failed
    return e
  }

  async function logOut() {
    const refreshToken = session.value?.refreshToken
    try {
      if (refreshToken) await api('/auth/logout', { method: 'POST', body: { refreshToken } })
    } catch { /* log out locally even if the server is unreachable */ }
    save(null)
  }

  function setBudget(min: number, max: number) {
    if (!user.value) return 'Log in first.'
    if (min < 0 || max < 0) return 'Budget cannot be negative.'
    if (min > max) return 'The minimum cannot be higher than the maximum.'
    budgets.value[user.value.id] = { min, max }
    return ''
  }

  return { user, signUp, logIn, logOut, setBudget }
}
