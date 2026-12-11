// Response shapes, taken from the backend services and mappers (not the raw Prisma tables).
export type RoleName = 'Registered User' | 'Tourism Staff / Admin'
export type BookingType = 'Solo' | 'Group' | 'Joiner'
export type BookingStatus = 'Pending' | 'Confirmed' | 'Cancelled' | 'Completed'
export interface Role { id: number; name: RoleName }
export interface User { id: number; name: string; email: string; role: RoleName; roleId: number; isActive: boolean; createdAt: string; updatedAt: string }
export interface AuthTokens { accessToken: string; refreshToken: string; expiresIn: number }
export interface Province { id: number; name: string }
export interface Municipality { id: number; name: string; provinceId: number; provinceName: string }
export interface Category { id: number; name: string; description: string | null }
export interface Fee { id: number; label: string; amountPhp: number }
export interface OpeningHours { id: number; days: string; opensCloses: string }
export interface HighlightTip { id: number; kind: 'highlight' | 'tip'; text: string }
interface Rating { avgRating?: number | null; reviewCount?: number }
export interface Destination extends Rating {
  id: number; slug: string; name: string; summary: string; imageUrl: string; imageAlt: string; capacity: number
  municipalityId: number; municipality: string; provinceId: number; province: string
  categories: { id: number; name: string }[]
  // detail endpoint only
  description?: string; bestTime?: string | null; gettingThere?: string | null
  latitude?: number | null; longitude?: number | null; status?: 'active' | 'inactive'
  fees?: Fee[]; openingHours?: OpeningHours[]; highlightTips?: HighlightTip[]
}
export interface Favorite { savedAt: string; destination: Destination }
export interface TourPackage extends Rating {
  id: number; slug: string; name: string; summary: string; tourType: 'Land Tour' | 'Island Hopping' | 'Combined'
  durationDays: number; imageUrl: string; imageAlt: string; minGroupSize: number; maxGroupSize: number; cancellationCutoffHours: number
  pricing: { currency: 'PHP'; perPerson: true; basePrice: number; foodIncludedPrice: number }
  downPayment: { percent: number; perPersonBase: number; perPersonFoodIncluded: number }
  stops: { order: number; dayNumber: number; destination: Pick<Destination, 'id' | 'slug' | 'name' | 'imageUrl' | 'imageAlt' | 'municipality' | 'province'> }[]
  inclusions: { id: number; item: string; isIncluded: boolean; notes: string | null }[]
  description?: string // detail endpoint only
}
export interface TourSchedule {
  id: number; packageId: number; departureDate: string; maxSlots: number; openForJoiners: boolean
  status: 'Open' | 'Full' | 'Cancelled' | 'Completed'; bookedGuests: number; remainingSlots: number
}
export interface Booking {
  id: string; userId: number | null; bookingType: BookingType; status: BookingStatus
  target: { type: 'destination' | 'tourPackage'; id: number; slug: string; name: string } | null
  visitDate: string; guests: number; includeFood: boolean; allergies: string | null
  pricing: { totalAmount: number | null; downPaymentAmount: number; downPaymentPaid: boolean }
  isWalkIn: boolean; walkIn: { name: string } | null
  cancellationDeadline: string | null; canCancel: boolean; createdAt: string
}
export interface PaginatedResponse<T> { data: T[]; meta: { total: number; page: number; limit: number; totalPages: number } }
