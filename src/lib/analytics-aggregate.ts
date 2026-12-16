// Aggregate executions/clicks into per-day buckets. Pure function — accepts
// raw rows from Prisma and produces an array suitable for a time-series
// chart. Timezone is explicit (default UTC) so unit tests stay deterministic.
//
// Output shape: { series: Array<{ date: string ("YYYY-MM-DD"), executions,
// publishes, clicks, success }>, totals: {...same fields summed} }
//
// Bucket fill: every day in [start, end] is included even if it has zero
// events. This stops the chart from showing gaps when nothing happened on
// a quiet day. Days are returned chronologically.

export interface DailyEvent {
  createdAt: Date | string
  status?: string
  platform?: string | null
}

export interface DailySeriesPoint {
  date: string
  executions: number
  publishes: number
  clicks: number
  success: number
}

export interface DailyAggregation {
  series: DailySeriesPoint[]
  totals: { executions: number; publishes: number; clicks: number; success: number }
}

export function toDateKey(d: Date | string, tzOffsetMinutes = 0): string {
  const date = typeof d === "string" ? new Date(d) : d
  if (isNaN(date.getTime())) return ""
  // Adjust for tz if provided: shift by tzOffsetMinutes (positive shifts forward).
  const shifted = new Date(date.getTime() + tzOffsetMinutes * 60_000)
  const yyyy = shifted.getUTCFullYear()
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0")
  const dd = String(shifted.getUTCDate()).padStart(2, "0")
  return `${yyyy}-${mm}-${dd}`
}

function shiftDay(key: string, deltaDays: number): string {
  const [y, m, d] = key.split("-").map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return toDateKey(date)
}

function compareDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function buildEmptySeries(startISO: Date | string, endISO: Date | string): DailySeriesPoint[] {
  const startKey = toDateKey(startISO)
  const endKey = toDateKey(endISO)
  if (!startKey || !endKey) return []
  const series: DailySeriesPoint[] = []
  let cursor = startKey
  // Prevent runaway loops on invalid ranges.
  for (let i = 0; i < 366 && cursor <= endKey; i++) {
    series.push({ date: cursor, executions: 0, publishes: 0, clicks: 0, success: 0 })
    cursor = shiftDay(cursor, 1)
  }
  return series.sort((a, b) => compareDates(a.date, b.date))
}

export function aggregateEventsByDay(
  executions: DailyEvent[],
  publishes: DailyEvent[] = [],
  clicks: DailyEvent[] = [],
  opts: { startDate: Date | string; endDate: Date | string; tzOffsetMinutes?: number } = {
    startDate: new Date(),
    endDate: new Date(),
  }
): DailyAggregation {
  const tz = opts.tzOffsetMinutes ?? 0
  const startKey = toDateKey(opts.startDate, tz)
  const endKey = toDateKey(opts.endDate, tz)
  const series = buildEmptySeries(opts.startDate, opts.endDate)
  const indexByDate = new Map(series.map((p) => [p.date, p]))

  const bump = (key: string, field: keyof DailySeriesPoint) => {
    const point = indexByDate.get(key)
    if (point) (point[field] as number)++
  }

  for (const e of executions) {
    const key = toDateKey(e.createdAt, tz)
    if (!indexByDate.has(key)) continue
    bump(key, "executions")
    if (e.status === "success") bump(key, "success")
  }
  for (const p of publishes) {
    const key = toDateKey(p.createdAt, tz)
    if (!indexByDate.has(key)) continue
    bump(key, "publishes")
  }
  for (const c of clicks) {
    const key = toDateKey(c.createdAt, tz)
    if (!indexByDate.has(key)) continue
    bump(key, "clicks")
  }

  const totals = series.reduce(
    (acc, p) => ({
      executions: acc.executions + p.executions,
      publishes: acc.publishes + p.publishes,
      clicks: acc.clicks + p.clicks,
      success: acc.success + p.success,
    }),
    { executions: 0, publishes: 0, clicks: 0, success: 0 }
  )

  return { series, totals }
}

// Project raw counts into a unique-by-day sequence avoiding noise from
// back-dated rows. Used to label axis ticks on the chart.
export function formatTickLabel(date: string): string {
  const [, m, d] = date.split("-")
  return `${d}/${m}`
}
