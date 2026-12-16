import { NextResponse } from "next/server"
import { apiKeyHeader } from "@/lib/schemas"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

const SYNC_CONFIG_KEY = "affiliate_sync"

function extractApiKey(request: Request): string | null {
  const headerResult = apiKeyHeader.safeParse({
    authorization: request.headers.get("authorization"),
  })
  if (!headerResult.success) return null
  const raw = headerResult.data.authorization
  if (!raw) return null
  if (!raw.startsWith("Bearer ")) return null
  const key = raw.slice("Bearer ".length).trim()
  return key.length > 0 ? key : null
}

export async function POST(request: Request) {
  const apiKey = extractApiKey(request)
  if (!apiKey) {
    return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 })
  }

  const user = await prisma.user.findUnique({ where: { apiKey } })
  if (!user) {
    return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 })
  }

  const appId = process.env.SHOPEE_OPEN_AFFILIATE_APP_ID
  const secret = process.env.SHOPEE_OPEN_AFFILIATE_SECRET

  const nowIso = new Date().toISOString()

  if (!appId || !secret) {
    await prisma.systemConfig.upsert({
      where: { key: SYNC_CONFIG_KEY },
      create: { key: SYNC_CONFIG_KEY, value: JSON.stringify({ lastCallAt: nowIso, lastStatus: "skipped" }) },
      update: { value: JSON.stringify({ lastCallAt: nowIso, lastStatus: "skipped" }) },
    })
    return NextResponse.json({
      ok: false,
      reason: "shopee_open_affiliate_not_configured",
      inserted: 0,
      lastCallAt: nowIso,
    })
  }

  // Future: GraphQL pull from open-api.affiliate.shopee.com.br — out of scope.
  await prisma.systemConfig.upsert({
    where: { key: SYNC_CONFIG_KEY },
    create: { key: SYNC_CONFIG_KEY, value: JSON.stringify({ lastCallAt: nowIso, lastStatus: "stub" }) },
    update: { value: JSON.stringify({ lastCallAt: nowIso, lastStatus: "stub" }) },
  })

  return NextResponse.json({ ok: true, inserted: 0, reason: "stub", lastCallAt: nowIso })
}

export async function GET() {
  const row = await prisma.systemConfig.findUnique({ where: { key: SYNC_CONFIG_KEY } })
  const lastCall = row ? safeParse(row.value) : null
  return NextResponse.json({
    ok: true,
    configured: Boolean(
      process.env.SHOPEE_OPEN_AFFILIATE_APP_ID && process.env.SHOPEE_OPEN_AFFILIATE_SECRET
    ),
    lastCallAt: lastCall?.lastCallAt ?? null,
    lastStatus: lastCall?.lastStatus ?? null,
  })
}

function safeParse(json: string) {
  try {
    return JSON.parse(json) as { lastCallAt?: string; lastStatus?: string }
  } catch {
    return null
  }
}
