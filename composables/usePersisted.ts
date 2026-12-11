// Shared state that is also saved in the browser (localStorage), so the demo data survives a refresh.
export function usePersisted<T>(key: string, init: () => T) {
  const state = useState<T>(key, init)
  const ready = useState(key + ':ready', () => false)
  if (import.meta.client && !ready.value) {
    ready.value = true
    try {
      const raw = localStorage.getItem(key)
      if (raw) state.value = JSON.parse(raw)
    } catch { /* ignore broken storage */ }
    effectScope(true).run(() =>
      watch(state, v => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* ignore */ } }, { deep: true })
    )
  }
  return state
}
