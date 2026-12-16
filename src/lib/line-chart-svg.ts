// Pure SVG line chart projection. Takes time-series data and renders math
// into a string of <path d="..."/> + axis ticks + dot positions. Keeping
// the projection pure (no React) means we can unit-test the exact pixel
// mapping to catch regressions when the chart resize logic changes.

export interface ChartPoint {
  x: number
  y: number
}

export interface ChartLayout {
  width: number
  height: number
  paddingTop: number
  paddingRight: number
  paddingBottom: number
  paddingLeft: number
}

export const DEFAULT_LAYOUT: ChartLayout = {
  width: 600,
  height: 220,
  paddingTop: 12,
  paddingRight: 12,
  paddingBottom: 28,
  paddingLeft: 36,
}

export interface ProjectedSeries {
  path: string
  dots: ChartPoint[]
  xTicks: Array<{ x: number; label: string; index: number }>
  yTicks: Array<{ y: number; label: string; value: number }>
  domain: { minValue: number; maxValue: number }
  inner: { width: number; height: number; originX: number; originY: number }
}

export function projectLineChart(
  values: number[],
  labels: string[],
  layout: ChartLayout = DEFAULT_LAYOUT
): ProjectedSeries {
  const innerWidth = layout.width - layout.paddingLeft - layout.paddingRight
  const innerHeight = layout.height - layout.paddingTop - layout.paddingBottom
  const originX = layout.paddingLeft
  const originY = layout.paddingTop + innerHeight

  // Domain: start at 0 so a quiet chart doesn't look dramatic; round max up.
  const rawMax = values.length > 0 ? Math.max(...values) : 0
  const maxValue = rawMax === 0 ? 1 : Math.ceil(rawMax * 1.1)

  const xStep = values.length > 1 ? innerWidth / (values.length - 1) : 0

  const dots: ChartPoint[] = values.map((v, i) => ({
    x: values.length === 1 ? originX + innerWidth / 2 : originX + i * xStep,
    y: originY - (v / maxValue) * innerHeight,
  }))

  const path =
    dots.length === 0
      ? ""
      : dots.reduce(
          (acc, p, i) => (i === 0 ? `M${p.x.toFixed(2)},${p.y.toFixed(2)}` : `${acc} L${p.x.toFixed(2)},${p.y.toFixed(2)}`),
          ""
        )

  // X axis: keep at most ~7 labels across the window to avoid overlap.
  const xTicks: ProjectedSeries["xTicks"] = []
  if (labels.length > 0) {
    const target = Math.min(7, labels.length)
    if (target === 1) {
      xTicks.push({ x: dots[0].x, label: labels[0], index: 0 })
    } else {
      for (let i = 0; i < target; i++) {
        const idx = Math.round((i * (labels.length - 1)) / (target - 1))
        xTicks.push({ x: dots[idx].x, label: labels[idx], index: idx })
      }
    }
  }

  // Y axis: 4 evenly-spaced ticks (0, q, mid, q, top).
  const yTicks: ProjectedSeries["yTicks"] = []
  for (let i = 0; i <= 4; i++) {
    const value = Math.round((maxValue * i) / 4)
    const y = originY - (value / maxValue) * innerHeight
    yTicks.push({ y, label: String(value), value })
  }

  return {
    path,
    dots,
    xTicks,
    yTicks,
    domain: { minValue: 0, maxValue },
    inner: { width: innerWidth, height: innerHeight, originX, originY },
  }
}

// Pick a renderable subset of dates to label on the X axis. We aim for ~7
// evenly-spaced labels and never repeat adjacent repeats.
export function downsampleLabels(dates: string[], maxLabels = 7): string[] {
  if (dates.length <= maxLabels) return dates
  const out: string[] = []
  for (let i = 0; i < maxLabels; i++) {
    const idx = Math.round((i * (dates.length - 1)) / (maxLabels - 1))
    out.push(dates[idx])
  }
  return out
}
