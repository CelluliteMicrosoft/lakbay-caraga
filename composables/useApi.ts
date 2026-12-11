export interface SessionUser { id: number; name: string; email: string; role: string }
export interface Session { accessToken: string; refreshToken: string; user: SessionUser }

const KEY = 'lc3:session'
const read = (): Session | null => {
  try { return JSON.parse(localStorage.getItem(KEY) || 'null') } catch { return null }
}
let refreshing: Promise<boolean> | null = null

export function errorText(e: any): string {
  const d = e?.data
  if (Array.isArray(d?.details)) return d.details.map((x: any) => x.errors?.join(', ') ?? x).join('. ')
  return d?.message ?? 'Cannot reach the server. Check that the backend is running.'
}

export function useApi() {
  const base = useRuntimeConfig().public.apiBase as string
  const router = useRouter()
  const session = useState<Session | null>(KEY, () => (import.meta.client ? read() : null))

  function save(s: Session | null) {
    session.value = s
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  }

  // The backend ends the session if an old refresh token is reused, so only one refresh may run at a time.
  function renew(stale: string) {
    const run = async () => {
      const s = read()
      if (!s) { save(null); return false }
      if (s.accessToken !== stale) { session.value = s; return true } // another request or tab already renewed
      try {
        const t = await $fetch<Session>(`${base}/auth/refresh`, { method: 'POST', body: { refreshToken: s.refreshToken } })
        save({ ...s, accessToken: t.accessToken, refreshToken: t.refreshToken })
        return true
      } catch (e: any) {
        if (e?.status === 401) { save(null); router.push('/login') }
        return false
      }
    }
    refreshing ??= (async () => (navigator.locks ? await navigator.locks.request(KEY, run) : await run()))()
      .finally(() => { refreshing = null })
    return refreshing
  }

  async function api<T>(path: string, opts: { method?: 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: object; query?: object } = {}): Promise<T> {
    const call = (token?: string) =>
      $fetch(base + path, { ...opts, headers: token ? { Authorization: `Bearer ${token}` } : {} } as any) as Promise<T>
    const token = read()?.accessToken
    try {
      return await call(token)
    } catch (e: any) {
      if (e?.status !== 401 || !token || !(await renew(token))) throw e
      return call(read()?.accessToken)
    }
  }

  return { api, session, save }
}
