export interface BudgetRangeValue { min: number; max: number }
export interface BudgetRangeItem<T> { item: T; cost: number; rating: number }
export function budgetRangeBadge(cost: number, b: BudgetRangeValue) {
  if (cost < b.min) return 'Below Budget'
  if (cost > b.max) return 'Above Budget'
  const position = (cost - b.min) / (b.max - b.min)
  return position <= 1/3 ? 'Budget-Friendly' : position <= 2/3 ? 'Best Value' : 'Premium Pick'
}
export function budgetRangeRank<T extends BudgetRangeItem<unknown>>(items: T[], b: BudgetRangeValue) {
  const midpoint = b.min + (b.max - b.min) / 2
  const valid = items.filter(x => Number.isFinite(x.cost) && x.cost >= 0)
  const matches = valid.filter(x => x.cost >= b.min && x.cost <= b.max)
    .sort((a, z) => Math.abs(a.cost - midpoint) - Math.abs(z.cost - midpoint) || z.rating - a.rating)
  const distance = (cost: number) => Math.max(b.min - cost, cost - b.max, 0)
  const nearby = valid.filter(x => distance(x.cost) > 0 && distance(x.cost) <= (b.max - b.min) * .2)
    .sort((a, z) => distance(a.cost) - distance(z.cost) || z.rating - a.rating).slice(0, 3)
  return { items: matches.length ? matches : nearby, count: matches.length, fallback: !matches.length && !!nearby.length }
}
