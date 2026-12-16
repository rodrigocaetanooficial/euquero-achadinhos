import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)

  const [executions, links, clicks, errors, todayClicks] = await Promise.all([
    prisma.execution.count({ where: { userId: user.id } }),
    prisma.link.count({ where: { userId: user.id } }),
    prisma.linkClick.count({
      where: { link: { userId: user.id } },
    }),
    prisma.error.count(),
    prisma.linkClick.count({
      where: {
        link: { userId: user.id },
        createdAt: { gte: startOfToday },
      },
    }),
  ])

  const recentExecutions = await prisma.execution.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { id: true, status: true, url: true, createdAt: true, productName: true },
  })

  return NextResponse.json({
    totalExecutions: executions,
    totalLinks: links,
    totalClicks: clicks,
    totalErrors: errors,
    todayClicks,
    recentExecutions,
  })
}
