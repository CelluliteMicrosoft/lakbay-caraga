import { usePersisted } from '~/composables/usePersisted'

export interface Feedback { id: string; name: string; rating: number; comment: string; bookingRef?: string; createdAt: number }

export function useFeedback() {
  const items = usePersisted<Feedback[]>('lc2:feedback', () => [])
  function add(f: Omit<Feedback, 'id' | 'createdAt'>) {
    items.value.unshift({ ...f, id: 'f' + Date.now(), createdAt: Date.now() })
  }
  return { items, add }
}
