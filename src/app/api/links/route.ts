import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { createLinkSchema } from "@/lib/schemas"
import { ZodError } from "zod"
import { randomBytes } from "crypto"

function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3003").replace(/\/$/, "")
}

function generateShortCode(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
  const bytes = randomBytes(6)
  let code = ""
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length]
  }
  return code
}

// GET /api/links — list links
export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const links = await prisma.link.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      clicks: { select: { id: true, platform: true, createdAt: true } },
    },
    take: 50,
  })

  const result = links.map((l) => ({
    id: l.id,
    shortCode: l.shortCode,
    productUrl: l.productUrl,
    productName: l.productName,
    totalClicks: l.clicks.length,
    platforms: [...new Set(l.clicks.map((c) => c.platform).filter(Boolean))] as string[],
    createdAt: l.createdAt,
  }))

  return NextResponse.json(result)
}

// POST /api/links — create short link
export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Body inválido: esperado JSON" }, { status: 400 })
  }

  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  let input
  try {
    input = createLinkSchema.parse(body)
  } catch (e) {
    if (e instanceof ZodError) {
      return NextResponse.json(
        { error: "Validação falhou", details: e.issues },
        { status: 400 },
      )
    }
    throw e
  }

  // Check if link already exists for this product
  const existing = await prisma.link.findFirst({
    where: { userId: user.id, productUrl: input.productUrl },
  })
  if (existing) {
    return NextResponse.json({ shortLink: `${getSiteUrl()}/${existing.shortCode}`, code: existing.shortCode })
  }

  const shortCode = generateShortCode()

  const link = await prisma.link.create({
    data: {
      userId: user.id,
      productUrl: input.productUrl,
      productName: input.productName,
      shortCode,
    },
  })

  return NextResponse.json({ shortLink: `${getSiteUrl()}/${shortCode}`, code: shortCode }, { status: 201 })
}
