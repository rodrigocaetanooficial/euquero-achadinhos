import { projectLineChart, downsampleLabels, DEFAULT_LAYOUT } from "@/lib/line-chart-svg"

describe("projectLineChart", () => {
  it("returns an empty path for empty input", () => {
    const result = projectLineChart([], [])
    expect(result.path).toBe("")
    expect(result.dots).toEqual([])
    expect(result.xTicks).toEqual([])
  })

  it("projects a single point at the center of the chart", () => {
    const result = projectLineChart([5], ["2026-06-01"])
    expect(result.dots).toHaveLength(1)
    const cx = result.dots[0].x
    expect(cx).toBe(DEFAULT_LAYOUT.paddingLeft + (DEFAULT_LAYOUT.width - DEFAULT_LAYOUT.paddingLeft - DEFAULT_LAYOUT.paddingRight) / 2)
  })

  it("returns 1 x-tick when there is a single point", () => {
    const result = projectLineChart([5], ["2026-06-01"])
    expect(result.xTicks).toHaveLength(1)
    expect(result.xTicks[0].label).toBe("2026-06-01")
  })

  it("X positions scale linearly across the inner width", () => {
    const result = projectLineChart([1, 2, 3, 4], ["a", "b", "c", "d"])
    const innerW = DEFAULT_LAYOUT.width - DEFAULT_LAYOUT.paddingLeft - DEFAULT_LAYOUT.paddingRight
    expect(result.dots[0].x).toBeCloseTo(DEFAULT_LAYOUT.paddingLeft, 2)
    expect(result.dots[3].x).toBeCloseTo(DEFAULT_LAYOUT.paddingLeft + innerW, 2)
    expect(result.dots[1].x).toBeCloseTo(DEFAULT_LAYOUT.paddingLeft + innerW / 3, 2)
  })

  it("Y=0 maps to the baseline (originY) and max maps near the top padding", () => {
    const result = projectLineChart([0, 10], ["a", "b"])
    const innerH = DEFAULT_LAYOUT.height - DEFAULT_LAYOUT.paddingTop - DEFAULT_LAYOUT.paddingBottom
    const originY = DEFAULT_LAYOUT.paddingTop + innerH
    expect(result.dots[0].y).toBeCloseTo(originY, 2)
    // ceil(10*1.1) = 11 → dot sits just below top padding (headroom).
    const topY = DEFAULT_LAYOUT.paddingTop + innerH * (1 - 10 / result.domain.maxValue)
    expect(result.dots[1].y).toBeCloseTo(topY, 2)
  })

  it("clamps max to >=1 when all values are zero", () => {
    const result = projectLineChart([0, 0, 0], ["a", "b", "c"])
    expect(result.domain.maxValue).toBeGreaterThanOrEqual(1)
  })

  it("expands max by 10% to leave headroom above the highest value", () => {
    const result = projectLineChart([100], ["a"])
    // rawMax=100 → ~110 after 10% expansion, ceiling lifts it slightly.
    expect(result.domain.maxValue).toBeGreaterThanOrEqual(110)
    expect(result.domain.maxValue).toBeLessThanOrEqual(120)
  })

  it("emits 5 y-ticks at 0, q, mid, q, top", () => {
    const result = projectLineChart([0, 5, 10], ["a", "b", "c"])
    expect(result.yTicks).toHaveLength(5)
    expect(result.yTicks[0].value).toBe(0)
    expect(result.yTicks[result.yTicks.length - 1].value).toBe(result.domain.maxValue)
    // strictly non-decreasing values from bottom to top (visually)
    const values = result.yTicks.map((t) => t.value)
    expect(values[0]).toBeLessThanOrEqual(values[values.length - 1])
  })

  it("emits at most 7 x-ticks regardless of point count", () => {
    const labels = Array.from({ length: 30 }, (_, i) => `d${i}`)
    const values = Array.from({ length: 30 }, () => 1)
    const result = projectLineChart(values, labels)
    expect(result.xTicks.length).toBeLessThanOrEqual(7)
  })

  it("x-ticks cover first and last points", () => {
    const labels = ["a", "b", "c", "d", "e", "f", "g"]
    const values = [1, 2, 3, 4, 5, 6, 7]
    const result = projectLineChart(values, labels, DEFAULT_LAYOUT)
    const indices = result.xTicks.map((t) => t.index)
    expect(indices).toContain(0)
    expect(indices).toContain(labels.length - 1)
  })

  it("builds an SVG path with M then L commands", () => {
    const result = projectLineChart([1, 2, 3], ["a", "b", "c"])
    expect(result.path).toMatch(/^M\d+\.\d+,\d+\.\d+ L\d+\.\d+,\d+\.\d+( L\d+\.\d+,\d+\.\d+)*$/)
  })

  it("respects custom layout dimensions", () => {
    const layout = { width: 400, height: 100, paddingTop: 5, paddingRight: 5, paddingBottom: 10, paddingLeft: 10 }
    const result = projectLineChart([1, 5, 9], ["a", "b", "c"], layout)
    const innerW = layout.width - layout.paddingLeft - layout.paddingRight
    expect(result.inner.width).toBe(innerW)
    expect(result.dots[0].x).toBeCloseTo(layout.paddingLeft, 2)
    expect(result.dots[2].x).toBeCloseTo(layout.paddingLeft + innerW, 2)
  })

  it("treats all points as zero (positive-only Y domain)", () => {
    const result = projectLineChart([0, 0, 0, 0], ["a", "b", "c", "d"])
    expect(result.domain.minValue).toBe(0)
    result.dots.forEach((d) => expect(d.y).toBeCloseTo(result.inner.originY, 2))
  })
})

describe("downsampleLabels", () => {
  it("returns input unchanged when shorter than maxLabels", () => {
    expect(downsampleLabels(["a", "b", "c"], 7)).toEqual(["a", "b", "c"])
  })

  it("downsamples to exactly maxLabels entries", () => {
    const labels = Array.from({ length: 30 }, (_, i) => `d${i}`)
    const result = downsampleLabels(labels, 7)
    expect(result).toHaveLength(7)
  })

  it("always includes the first and last label when down-sampling", () => {
    const labels = Array.from({ length: 30 }, (_, i) => `d${i}`)
    const result = downsampleLabels(labels, 5)
    expect(result[0]).toBe("d0")
    expect(result[result.length - 1]).toBe(`d${labels.length - 1}`)
  })

  it("uses default maxLabels=7", () => {
    const labels = Array.from({ length: 60 }, (_, i) => `d${i}`)
    const result = downsampleLabels(labels)
    expect(result).toHaveLength(7)
  })
})
