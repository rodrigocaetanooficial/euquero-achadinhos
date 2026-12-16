import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// GET /api/brand — public endpoint (no auth required)
// Returns only safe, non-sensitive branding fields: logoUrl, appName
export async function GET() {
  try {
    const config = await prisma.systemConfig.findUnique({ where: { key: "general" } })
    if (!config) return NextResponse.json({ logoUrl: null, appName: null })

    let value: Record<string, string> = {}
    try { value = JSON.parse(config.value) } catch { /* ignore */ }

    return NextResponse.json({
      logoUrl: value.logoUrl ?? null,
      appName: value.appName ?? null,
    })
  } catch {
    return NextResponse.json({ logoUrl: null, appName: null })
  }
}
