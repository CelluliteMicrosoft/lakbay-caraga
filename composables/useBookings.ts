import { useApi } from '~/composables/useApi'

export type Status = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled'
export interface Booking {
  id: string; status: Status; bookingType: 'Solo' | 'Group' | 'Joiner'
  target: { type: 'destination' | 'tourPackage'; slug: string; name: string } | null
  visitDate: string; guests: number; includeFood: boolean; allergies: string | null
  pricing: { totalAmount: number | null; downPaymentAmount: number; downPaymentPaid: boolean }
  isWalkIn: boolean; walkIn: { name: string } | null
  cancellationDeadline: string | null; canCancel: boolean; createdAt: string
}
export interface NewBooking {
  destinationId?: number; tourPackageId?: number; bookingType: 'Solo' | 'Group' | 'Joiner'
  visitDate: string; guests: number; includeFood?: boolean; allergies?: string
}
export interface Place { id: number; fees: { id: number; label: string; amountPhp: number }[] }
export interface TourPackage {
  id: number; name: string; minGroupSize: number; maxGroupSize: number
  pricing: { basePrice: number; foodIncludedPrice: number }
  downPayment: { percent: number }
  stops: { destination: { slug: string } }[]
}

// Frontend destination id -> backend slug. Only these places exist in the database seed.
export const SLUGS: Record<string, string> = {
  'enchanted-river': 'hinatuan-enchanted-river',
  'tinuyan-falls': 'tinuy-an-falls',
  'magpupungko-rock-pools': 'magpupungko-rock-pools',
  'britania-islands': 'britania-group-of-islands',
  'balangay-shrine': 'balangay-shrine-museum',
  'cagwait-white-beach': 'cagwait-white-beach'
}
export const localId = (slug?: string) => Object.keys(SLUGS).find(k => SLUGS[k] === slug)
export const refOf = (b: Booking) => b.id.slice(0, 8).toUpperCase()

export function useBookings() {
  const { api } = useApi()
  const list = async (query: object = {}) =>
    (await api<{ data: Booking[] }>('/bookings', { query: { limit: 100, ...query } })).data
  const create = (body: NewBooking) => api<Booking>('/bookings', { method: 'POST', body })
  const createWalkIn = (body: NewBooking & { walkInName: string; walkInContact?: string }) =>
    api<Booking>('/bookings/walk-in', { method: 'POST', body })
  const cancel = (id: string) => api<Booking>(`/bookings/${id}/status`, { method: 'PATCH', body: { status: 'Cancelled' } })
  const getPlace = (destId: string) => api<Place>(`/destinations/${SLUGS[destId] ?? destId}`)
  const getPackages = async (destId: string) =>
    (await api<{ data: TourPackage[] }>('/tour-packages', { query: { limit: 100 } })).data
      .filter(p => p.stops.some(s => s.destination.slug === SLUGS[destId]))

  return { list, create, createWalkIn, cancel, getPlace, getPackages }
}
