import { buildEmptySeries, toDateKey } from "./analytics-aggregate"

export interface ConversionLike {
  orderId: string
  commissionCents: number
  orderAmountCents?: number
  status: string
  createdAt?: Date | string
  shortCode?: string | null
  itemId?: string | null
}

export interface RevenueSeriesPoint {
  date: string
  orders: number
  revenueCents: number
}

export interface RevenueAggregate {
  series: RevenueSeriesPoint[]
  totals: {
    orders: number
    revenueCents: number
    conversionRate: number
  }
}

const REVENUE_STATUSES = new Set(["paid", "approved"])

export function conversionRevenueCents(convs: ConversionLike[]): number {
  return convs.reduce((sum, c) => {
    if (!REVENUE_STATUSES.has(c.status)) return sum
    return sum + (Number.isFinite(c.commissionCents) ? c.commissionCents : 0)
  }, 0)
}

export interface AggregateConversionsOpts {
  startDate: Date | string
  endDate: Date | string
  tzOffsetMinutes?: number
  clicks?: number
}

export function aggregateConversionsByDay(
  conversions: ConversionLike[],
  opts: AggregateConversionsOpts
): RevenueAggregate {
  const series = buildEmptySeries(opts.startDate, opts.endDate)
  const indexByDate = new Map<string, RevenueSeriesPoint>(series.map((p) => [p.date, { date: p.date, orders: 0, revenueCents: 0 }]))

  for (const conv of conversions) {
    if (!conv.createdAt) continue
    const key = toDateKey(conv.createdAt, opts.tzOffsetMinutes ?? 0)
    if (!key) continue
    const bucket = indexByDate.get(key)
    if (!bucket) continue
    bucket.orders += 1
    if (REVENUE_STATUSES.has(conv.status)) {
      bucket.revenueCents += Number.isFinite(conv.commissionCents) ? conv.commissionCents : 0
    }
  }

  const materialized = Array.from(indexByDate.values()).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  const totals = materialized.reduce(
    (acc, p) => ({
      orders: acc.orders + p.orders,
      revenueCents: acc.revenueCents + p.revenueCents,
    }),
    { orders: 0, revenueCents: 0 }
  )

  const clickCount = opts.clicks ?? 0
  const conversionRate = clickCount > 0 ? totals.orders / clickCount : 0

  return {
    series: materialized,
    totals: {
      orders: totals.orders,
      revenueCents: totals.revenueCents,
      conversionRate,
    },
  }
}

const BR_FORMATTER = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatBRLFromCents(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0
  const reais = safe / 100
  return `R$ ${BR_FORMATTER.format(reais)}`
}
