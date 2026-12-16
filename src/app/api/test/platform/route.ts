import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { getAllPlatforms } from "@/platforms"
import { z } from "zod"

const testSchema = z.object({ platform: z.string().min(1) })

export async function POST(request: Request) {
  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 })
  }

  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const parsed = testSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })

  const up = await prisma.userPlatform.findUnique({
    where: { userId_platform: { userId: user.id, platform: parsed.data.platform } },
  })
  if (!up?.enabled) return NextResponse.json({ message: "Plataforma não habilitada" }, { status: 400 })

  let cfg: Record<string, string> = {}
  try { cfg = (JSON.parse(up.config || "{}").fields || {}) as Record<string, string> } catch {}

  const platform = getAllPlatforms().find((p) => p.id === parsed.data.platform)
  if (!platform) return NextResponse.json({ message: "Plataforma não encontrada" }, { status: 404 })

  const result = await platform.testConnection(cfg)
  return NextResponse.json(result)
}
