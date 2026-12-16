import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { z } from "zod"

const configSchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
})

// GET /api/config?key=xxx
export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const { searchParams } = new URL(request.url)
  const key = searchParams.get("key")
  if (!key) return NextResponse.json({ error: "Missing key" }, { status: 400 })

  const config = await prisma.systemConfig.findUnique({ where: { key } })
  if (!config) return NextResponse.json({ value: null })

  try {
    return NextResponse.json({ value: JSON.parse(config.value) })
  } catch {
    return NextResponse.json({ value: config.value })
  }
}

// POST /api/config
export async function POST(request: Request) {
  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 })
  }

  const user = await authenticate(request)
  if (user instanceof NextResponse) return user
  if (user.role !== "admin") return NextResponse.json({ error: "Apenas admin" }, { status: 403 })

  const parsed = configSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })

  await prisma.systemConfig.upsert({
    where: { key: parsed.data.key },
    update: { value: JSON.stringify(parsed.data.value) },
    create: { key: parsed.data.key, value: JSON.stringify(parsed.data.value) },
  })

  return NextResponse.json({ success: true })
}
