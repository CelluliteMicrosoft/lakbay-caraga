// All rates are sample values. Replace with real rules from the backend in the Final.
export const RATES = { adult: 1, child: 0.5, senior: 0.8 }
export const MAX_OUT_RATE = 0.3 // "Max out" = visit every stop in the tour

export interface Guests { adults: number; children: number; seniors: number }
export const guestCount = (g: Guests) => g.adults + g.children + g.seniors

export function quote(price: number, g: Guests, maxOut: boolean) {
  const lines = [
    { label: `Adults × ${g.adults}`, amount: g.adults * price * RATES.adult },
    { label: `Children × ${g.children}`, amount: g.children * price * RATES.child },
    { label: `Seniors × ${g.seniors}`, amount: g.seniors * price * RATES.senior }
  ].filter(l => l.amount > 0)
  const subtotal = lines.reduce((n, l) => n + l.amount, 0)
  const maxOutFee = maxOut ? Math.round(subtotal * MAX_OUT_RATE) : 0
  return { lines, subtotal, maxOutFee, total: Math.round(subtotal + maxOutFee) }
}

export type BudgetState = 'under' | 'within' | 'over' | null
export interface Budget { min: number; max: number }

export function budgetState(price: number, b?: Budget | null): BudgetState {
  if (!b) return null
  return price < b.min ? 'under' : price > b.max ? 'over' : 'within'
}
export const BUDGET_TEXT = { under: 'Under your budget', within: 'Within your budget', over: 'Over your budget' }

// Refund rules (sample): 7+ days before = 100%, 3 to 6 days = 50%, less than 3 days = none
export const refundPercent = (daysLeft: number) => (daysLeft >= 7 ? 100 : daysLeft >= 3 ? 50 : 0)
