import {
  aggregateEventsByDay,
  buildEmptySeries,
  toDateKey,
  formatTickLabel,
} from "@/lib/analytics-aggregate"

describe("toDateKey", () => {
  it("formats a Date as YYYY-MM-DD", () => {
    expect(toDateKey(new Date("2026-06-18T12:00:00Z"))).toBe("2026-06-18")
  })

  it("accepts ISO string input", () => {
    expect(toDateKey("2026-06-18T12:00:00Z")).toBe("2026-06-18")
  })

  it("pads month and day with zeros", () => {
    expect(toDateKey("2026-01-05T00:00:00Z")).toBe("2026-01-05")
  })

  it("returns empty string for invalid input", () => {
    expect(toDateKey("not-a-date")).toBe("")
    expect(toDateKey(new Date("invalid"))).toBe("")
  })

  it("applies tz offset", () => {
    // 2026-06-18T01:00:00Z = 2026-06-17 22:00 -03
    expect(toDateKey("2026-06-18T01:00:00Z", 180)).toBe("2026-06-18")
    expect(toDateKey("2026-06-18T01:00:00Z", -180)).toBe("2026-06-17")
  })
})

describe("buildEmptySeries", () => {
  it("produces one bucket per day inclusive", () => {
    const series = buildEmptySeries("2026-06-01", "2026-06-03")
    expect(series).toHaveLength(3)
    expect(series.map((p) => p.date)).toEqual(["2026-06-01", "2026-06-02", "2026-06-03"])
  })

  it("includes single-day range", () => {
    const series = buildEmptySeries("2026-06-01", "2026-06-01")
    expect(series).toHaveLength(1)
  })

  it("returns empty array when end < start", () => {
    expect(buildEmptySeries("2026-06-10", "2026-06-01")).toEqual([])
  })

  it("caps series length at 366 entries (safety)", () => {
    const series = buildEmptySeries("2020-01-01", "2030-01-01")
    expect(series.length).toBeLessThanOrEqual(366)
  })

  it("initialises every bucket to zero", () => {
    const series = buildEmptySeries("2026-06-01", "2026-06-02")
    expect(series[0]).toEqual({
      date: "2026-06-01",
      executions: 0,
      publishes: 0,
      clicks: 0,
      success: 0,
    })
  })

  it("returns chronologically sorted series", () => {
    const series = buildEmptySeries("2026-06-05", "2026-06-10")
    const dates = series.map((p) => p.date)
    expect([...dates].sort()).toEqual(dates)
  })
})

describe("aggregateEventsByDay", () => {
  it("aggregates executions into the correct day bucket", () => {
    const result = aggregateEventsByDay(
      [
        { createdAt: "2026-06-01T08:00:00Z", status: "success" },
        { createdAt: "2026-06-01T20:00:00Z", status: "failed" },
        { createdAt: "2026-06-03T10:00:00Z", status: "success" },
      ],
      [],
      [],
      { startDate: "2026-06-01", endDate: "2026-06-03" }
    )
    expect(result.series[0].executions).toBe(2)
    expect(result.series[0].success).toBe(1)
    expect(result.series[1].executions).toBe(0)
    expect(result.series[2].executions).toBe(1)
    expect(result.series[2].success).toBe(1)
  })

  it("counts publishes separately from executions", () => {
    const result = aggregateEventsByDay(
      [{ createdAt: "2026-06-01T08:00:00Z", status: "success" }],
      [{ createdAt: "2026-06-01T08:30:00Z" }],
      [],
      { startDate: "2026-06-01", endDate: "2026-06-01" }
    )
    expect(result.series[0].executions).toBe(1)
    expect(result.series[0].publishes).toBe(1)
  })

  it("counts clicks separately from publishes", () => {
    const result = aggregateEventsByDay(
      [],
      [],
      [
        { createdAt: "2026-06-01T08:00:00Z" },
        { createdAt: "2026-06-01T09:00:00Z" },
        { createdAt: "2026-06-01T10:00:00Z" },
      ],
      { startDate: "2026-06-01", endDate: "2026-06-01" }
    )
    expect(result.series[0].clicks).toBe(3)
  })

  it("ignores events outside the date range", () => {
    const result = aggregateEventsByDay(
      [{ createdAt: "2026-05-30T08:00:00Z" }, { createdAt: "2026-07-01T08:00:00Z" }],
      [],
      [],
      { startDate: "2026-06-01", endDate: "2026-06-30" }
    )
    const total = result.series.reduce((acc, p) => acc + p.executions, 0)
    expect(total).toBe(0)
  })

  it("produces correct totals across all buckets", () => {
    const result = aggregateEventsByDay(
      [
        { createdAt: "2026-06-01T08:00:00Z", status: "success" },
        { createdAt: "2026-06-02T08:00:00Z", status: "success" },
        { createdAt: "2026-06-02T08:00:00Z", status: "failed" },
      ],
      [{ createdAt: "2026-06-01T08:00:00Z" }],
      [{ createdAt: "2026-06-02T08:00:00Z" }],
      { startDate: "2026-06-01", endDate: "2026-06-02" }
    )
    expect(result.totals).toEqual({ executions: 3, publishes: 1, clicks: 1, success: 2 })
  })

  it("only counts execution.status='success' for the success bucket", () => {
    const result = aggregateEventsByDay(
      [
        { createdAt: "2026-06-01T08:00:00Z", status: "success" },
        { createdAt: "2026-06-01T09:00:00Z", status: "partial" },
        { createdAt: "2026-06-01T10:00:00Z", status: "failed" },
      ],
      [],
      [],
      { startDate: "2026-06-01", endDate: "2026-06-01" }
    )
    expect(result.series[0].success).toBe(1)
    expect(result.series[0].executions).toBe(3)
  })

  it("respects tz offset when bucketing", () => {
    // 2026-06-01T02:00:00Z with +180 minutes offset = 2026-06-01T05:00 local
    const result = aggregateEventsByDay(
      [{ createdAt: "2026-06-01T02:00:00Z", status: "success" }],
      [],
      [],
      { startDate: "2026-06-01", endDate: "2026-06-01", tzOffsetMinutes: 180 }
    )
    expect(result.series[0].executions).toBe(1)
  })

  it("handles empty input gracefully", () => {
    const result = aggregateEventsByDay([], [], [], { startDate: "2026-06-01", endDate: "2026-06-03" })
    expect(result.series).toHaveLength(3)
    expect(result.totals).toEqual({ executions: 0, publishes: 0, clicks: 0, success: 0 })
  })

  it("treats missing status as non-success", () => {
    const result = aggregateEventsByDay(
      [{ createdAt: "2026-06-01T08:00:00Z" }],
      [],
      [],
      { startDate: "2026-06-01", endDate: "2026-06-01" }
    )
    expect(result.series[0].executions).toBe(1)
    expect(result.series[0].success).toBe(0)
  })
})

describe("formatTickLabel", () => {
  it("formats as DD/MM", () => {
    expect(formatTickLabel("2026-06-18")).toBe("18/06")
  })

  it("zero-pads single-digit day and month", () => {
    expect(formatTickLabel("2026-01-05")).toBe("05/01")
  })
})
