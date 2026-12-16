import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

export async function GET(request: Request) {
  let user
  try {
    user = await authenticate(request)
  } catch {
    return NextResponse.json({ error: "Erro de autenticação" }, { status: 500 })
  }
  if (user instanceof NextResponse) return user

  try {
    const [errors, criticalCount, errorCount, warningCount] = await Promise.all([
      prisma.error.findMany({
        orderBy: { timestamp: "desc" },
        take: 50,
        include: {
          execution: {
            select: { id: true, url: true, productName: true },
          },
        },
      }),
      prisma.error.count({ where: { level: "critical" } }),
      prisma.error.count({ where: { level: "error" } }),
      prisma.error.count({ where: { level: "warning" } }),
    ])

    return NextResponse.json({
      errors,
      counts: { critical: criticalCount, error: errorCount, warning: warningCount },
    })
  } catch (e) {
    const msg = (e as Error).message
    console.error("[errors GET]", msg)
    if (msg.includes("no such table") || msg.includes("no such column")) {
      return NextResponse.json({ errors: [], counts: { critical: 0, error: 0, warning: 0 } })
    }
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
