import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { aggregateEventsByDay } from "@/lib/analytics-aggregate"
import { aggregateConversionsByDay } from "@/lib/conversion-aggregate"

export async function GET(request: Request) {
  let user
  try {
    user = await authenticate(request)
  } catch {
    return NextResponse.json({ error: "Erro de autenticação" }, { status: 500 })
  }
  if (user instanceof NextResponse) return user

  const url = new URL(request.url)
  const daysParam = url.searchParams.get("days")
  const days = daysParam ? parseInt(daysParam, 10) : 30 // Default to 30 days
  const validDays = isNaN(days) || days <= 0 ? 30 : days

  try {
    return await getAnalytics(user.id, validDays)
  } catch (e) {
    const msg = (e as Error).message
    console.error("[analytics]", msg)
    if (msg.includes("no such table") || msg.includes("no such column")) {
      return NextResponse.json(getEmptyAnalytics())
    }
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

function getEmptyAnalytics() {
  return {
    totalExecutions: 0, successfulExecutions: 0, failedExecutions: 0, partialExecutions: 0,
    successRate: 0, topClickedProducts: [], platformBreakdown: [], totalPlatformPublishes: 0,
    daily: {
      series: [],
      totals: { executions: 0, publishes: 0, clicks: 0, success: 0, revenueCents: 0, orders: 0, conversionRate: 0 }
    },
    revenue: { revenueCents: 0, orders: 0, conversionRate: 0 },
    days: 30
  }
}

async function getAnalytics(userId: string, days: number) {
  const dateLimit = new Date(Date.now() - days * 24 * 60 * 60 * 1000)

  const [totalExecutions, successfulExecutions, failedExecutions, partialExecutions, platformResults, topLinks] = await Promise.all([
    prisma.execution.count({ where: { userId, createdAt: { gte: dateLimit } } }),
    prisma.execution.count({ where: { userId, status: "success", createdAt: { gte: dateLimit } } }),
    prisma.execution.count({ where: { userId, status: "failed", createdAt: { gte: dateLimit } } }),
    prisma.execution.count({ where: { userId, status: "partial", createdAt: { gte: dateLimit } } }),
    prisma.executionResult.groupBy({
      by: ["platform"],
      where: {
        execution: { userId, createdAt: { gte: dateLimit } },
        status: "success",
        createdAt: { gte: dateLimit }
      },
      _count: { platform: true },
      orderBy: { _count: { platform: "desc" } },
    }),
    prisma.link.findMany({
      where: { userId, productName: { not: null }, createdAt: { gte: dateLimit } },
      orderBy: { clicks: { _count: "desc" } },
      take: 5,
      select: {
        id: true,
        productName: true,
        productUrl: true,
        shortCode: true,
        _count: { select: { clicks: true } },
        clicks: {
          select: { platform: true },
          where: { createdAt: { gte: dateLimit } },
        },
      },
    }),
  ])

  const topClickedProducts = topLinks
    .filter((l) => l.productName)
    .map((l) => {
      const platformCounts: Record<string, number> = {}
      for (const click of l.clicks) {
        const platform = click.platform || "direct"
        platformCounts[platform] = (platformCounts[platform] || 0) + 1
      }
      const clicksByPlatform = Object.entries(platformCounts)
        .map(([platform, count]) => ({ platform, count }))
        .sort((a, b) => b.count - a.count)

      return {
        name: l.productName!,
        productUrl: l.productUrl,
        shortCode: l.shortCode,
        clicks: l._count.clicks,
        clicksByPlatform,
      }
    })

  const platformColors: Record<string, string> = {
    whatsapp: "#25D366",
    facebook: "#1877F2",
    instagram: "#E4405F",
    telegram: "#0088CC",
    tiktok: "#000000",
    pinterest: "#BD081C",
    "youtube-shorts": "#FF0000",
  }

  const platformBreakdown = platformResults.map((p) => ({
    platform: p.platform,
    count: p._count.platform,
    color: platformColors[p.platform] || "#888888",
  }))

  const totalPlatformPublishes = platformBreakdown.reduce((sum, p) => sum + p.count, 0)

  const successRate = totalExecutions > 0 ? Math.round((successfulExecutions / totalExecutions) * 100) : 0

  // Time-series aggregation: fetch raw events for the same window and bucket
  // them by day. We already filtered to [now - days, now] by dateLimit so
  // the aggregator's date range is just the visible window.
  const endDate = new Date()
  const startDate = dateLimit
  const [allExecutions, allPublishes, allClicks] = await Promise.all([
    prisma.execution.findMany({
      where: { userId, createdAt: { gte: dateLimit } },
      select: { createdAt: true, status: true },
    }),
    prisma.executionResult.findMany({
      where: {
        execution: { userId, createdAt: { gte: dateLimit } },
        status: "success",
        createdAt: { gte: dateLimit },
      },
      select: { createdAt: true, platform: true },
    }),
    prisma.linkClick.findMany({
      where: { link: { userId }, createdAt: { gte: dateLimit } },
      select: { createdAt: true, platform: true },
    }),
  ])

  const daily = aggregateEventsByDay(
    allExecutions,
    allPublishes,
    allClicks,
    { startDate, endDate }
  )

  // Pull conversion rows scoped to the user (when available) plus global ones
  // not yet associated, then bucketize them through the same aggregator. We
  // tolerate the table being absent (old deploys) by returning an empty shape.
  let revenue = { revenueCents: 0, orders: 0, conversionRate: 0 }
  const baseSeries = daily.series.map((p) => ({
    date: p.date,
    revenueCents: 0,
    orders: 0,
    executions: p.executions,
    publishes: p.publishes,
    clicks: p.clicks,
    success: p.success,
  }))

  try {
    const allConversions = await prisma.conversion.findMany({
      where: { createdAt: { gte: dateLimit } },
      select: { orderId: true, commissionCents: true, status: true, createdAt: true },
    })
    const conversionAgg = aggregateConversionsByDay(allConversions, {
      startDate,
      endDate,
      clicks: allClicks.length,
    })
    revenue = conversionAgg.totals
    const byDate = new Map(conversionAgg.series.map((p) => [p.date, p]))
    var revenueSeries = baseSeries.map((point) => {
      const r = byDate.get(point.date)
      return r
        ? { ...point, revenueCents: r.revenueCents, orders: r.orders }
        : point
    })
  } catch (e) {
    const msg = (e as Error).message
    // Table may not exist yet on a fresh deploy; tolerate silently.
    if (!msg.includes("no such table") && !msg.includes("no such column")) {
      console.error("[analytics:conversions]", msg)
    }
    var revenueSeries = baseSeries
  }

  return NextResponse.json({
    totalExecutions,
    successfulExecutions,
    failedExecutions,
    partialExecutions,
    successRate,
    topClickedProducts,
    platformBreakdown,
    totalPlatformPublishes,
    daily: { series: revenueSeries, totals: { ...daily.totals, ...revenue } },
    revenue,
    days
  })
}
