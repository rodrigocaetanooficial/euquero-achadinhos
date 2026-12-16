import { aggregateConversionsByDay, conversionRevenueCents, formatBRLFromCents, type ConversionLike } from "./conversion-aggregate"

const day = (ymd: string, hour = 12) => new Date(`${ymd}T${String(hour).padStart(2, "0")}:00:00Z`)

describe("conversion-aggregate", () => {
  describe("conversionRevenueCents", () => {
    it("counts paid and approved conversions; ignores pending and rejected", () => {
      const convs: ConversionLike[] = [
        { orderId: "1", commissionCents: 1000, status: "paid" },
        { orderId: "2", commissionCents: 750, status: "approved" },
        { orderId: "3", commissionCents: 9999, status: "pending" },
        { orderId: "4", commissionCents: 4321, status: "rejected" },
      ]
      expect(conversionRevenueCents(convs)).toBe(1750)
    })

    it("returns 0 for empty input", () => {
      expect(conversionRevenueCents([])).toBe(0)
    })

    it("treats unknown statuses as 0", () => {
      const convs: ConversionLike[] = [{ orderId: "1", commissionCents: 500, status: "weird" }]
      expect(conversionRevenueCents(convs)).toBe(0)
    })
  })

  describe("aggregateConversionsByDay", () => {
    it("returns empty series spanning the range when no conversions match", () => {
      const start = day("2025-01-01")
      const end = day("2025-01-03")
      const result = aggregateConversionsByDay([], {
        startDate: start,
        endDate: end,
      })
      expect(result.series).toHaveLength(3)
      expect(result.totals.orders).toBe(0)
      expect(result.totals.revenueCents).toBe(0)
      expect(result.totals.conversionRate).toBe(0)
    })

    it("buckets conversions by day in UTC", () => {
      const convs: ConversionLike[] = [
        { orderId: "1", commissionCents: 500, createdAt: day("2025-01-02", 0), status: "paid" },
        { orderId: "2", commissionCents: 700, createdAt: day("2025-01-02", 23), status: "paid" },
        { orderId: "3", commissionCents: 200, createdAt: day("2025-01-03", 5), status: "approved" },
      ]
      const result = aggregateConversionsByDay(convs, {
        startDate: day("2025-01-01"),
        endDate: day("2025-01-03"),
      })
      const seriesByDate = Object.fromEntries(result.series.map((p) => [p.date, p]))
      expect(seriesByDate["2025-01-02"].orders).toBe(2)
      expect(seriesByDate["2025-01-02"].revenueCents).toBe(1200)
      expect(seriesByDate["2025-01-03"].orders).toBe(1)
      expect(seriesByDate["2025-01-03"].revenueCents).toBe(200)
      expect(result.totals.orders).toBe(3)
      expect(result.totals.revenueCents).toBe(1400)
    })

    it("tzOffsetMinutes shifts bucketing to local date", () => {
      const convs: ConversionLike[] = [
        {
          orderId: "1",
          commissionCents: 999,
          createdAt: new Date("2025-01-02T23:30:00Z"),
          status: "paid",
        },
      ]
      const utcResult = aggregateConversionsByDay(convs, {
        startDate: day("2025-01-02"),
        endDate: day("2025-01-04"),
      })
      // Positive offset = forward shift (UTC+1 → +60).
      const localResult = aggregateConversionsByDay(convs, {
        startDate: day("2025-01-02"),
        endDate: day("2025-01-04"),
        tzOffsetMinutes: 60,
      })
      const utcByDate = Object.fromEntries(utcResult.series.map((p) => [p.date, p]))
      const localByDate = Object.fromEntries(localResult.series.map((p) => [p.date, p]))
      expect(utcByDate["2025-01-02"].orders).toBe(1)
      expect(localByDate["2025-01-03"].orders).toBe(1)
    })

    it("computes conversionRate = orders / clicks when clicks are passed", () => {
      const convs: ConversionLike[] = [
        { orderId: "1", commissionCents: 500, createdAt: day("2025-01-02"), status: "paid" },
        { orderId: "2", commissionCents: 700, createdAt: day("2025-01-02"), status: "paid" },
      ]
      const result = aggregateConversionsByDay(convs, {
        startDate: day("2025-01-01"),
        endDate: day("2025-01-03"),
        clicks: 20,
      })
      expect(result.totals.conversionRate).toBeCloseTo(0.1, 4)
    })

    it("conversionRate is 0 when clicks is 0 or undefined", () => {
      const convs: ConversionLike[] = [
        { orderId: "1", commissionCents: 500, createdAt: day("2025-01-02"), status: "paid" },
      ]
      const result = aggregateConversionsByDay(convs, {
        startDate: day("2025-01-01"),
        endDate: day("2025-01-03"),
      })
      expect(result.totals.conversionRate).toBe(0)
    })

    it("series is sorted ascending by date", () => {
      const out = aggregateConversionsByDay([], { startDate: day("2025-01-01"), endDate: day("2025-01-03") })
      const dates = out.series.map((p) => p.date)
      expect(dates).toEqual([...dates].sort())
    })
  })

  describe("formatBRLFromCents", () => {
    it.each([
      [0, "R$ 0,00"],
      [1, "R$ 0,01"],
      [99, "R$ 0,99"],
      [100, "R$ 1,00"],
      [1234, "R$ 12,34"],
      [100000, "R$ 1.000,00"],
      [123456, "R$ 1.234,56"],
      [1000000, "R$ 10.000,00"],
    ])("formats %i cents as %s", (cents, expected) => {
      expect(formatBRLFromCents(cents)).toBe(expected)
    })
  })
})

void day
