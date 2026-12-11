import { errorText, useApi } from '~/composables/useApi'
import type { Favorite } from '~/types/api'

export function useFavorites() {
  const { api, session } = useApi()
  const items = useState<Favorite[] | null>('favorites', () => null)
  const owner = useState<number | null>('favorites-owner', () => null)
  const error = useState('favorites-error', () => '')
  const isSaved = (slug?: string) => !!items.value?.some(f => f.destination.slug === slug)

  async function load(force = false) {
    const id = session.value?.user.id ?? null
    if (!id) { items.value = owner.value = null; return }
    if (!force && owner.value === id) return
    owner.value = id // set first so many cards share one request
    items.value = null
    try { items.value = await api<Favorite[]>('/favorites'); error.value = '' }
    catch (e) { owner.value = null; error.value = errorText(e) }
  }

  async function toggle(slug: string) {
    if (!session.value) return navigateTo('/login')
    try {
      const saved = items.value?.find(f => f.destination.slug === slug)
      if (saved) await api(`/favorites/${saved.destination.id}`, { method: 'DELETE' })
      else {
        const { id } = await api<{ id: number }>(`/destinations/${slug}`)
        await api('/favorites', { method: 'POST', body: { destinationId: id } })
      }
      await load(true)
    } catch (e) { error.value = errorText(e) }
  }

  return { items, error, isSaved, load, toggle }
}
