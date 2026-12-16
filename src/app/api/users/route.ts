import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { hashSync } from "bcryptjs"
import { randomBytes } from "crypto"
import { z } from "zod"

const createUserSchema = z.object({
  username: z.string().min(2).max(30),
  password: z.string().min(8),
  name: z.string().optional(),
  avatar: z.string().optional(),
  role: z.enum(["admin", "user"]).optional().default("user"),
})

function generateApiKey(): string {
  return "spk_live_" + randomBytes(16).toString("hex")
}

// GET /api/users
export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user
  if (user.role !== "admin") return NextResponse.json({ error: "Acesso negado" }, { status: 403 })

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, username: true, name: true, role: true, enabled: true, apiKey: true, createdAt: true },
  })

  return NextResponse.json(users)
}

// POST /api/users
export async function POST(request: Request) {
  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 })
  }

  const user = await authenticate(request)
  if (user instanceof NextResponse) return user
  if (user.role !== "admin") return NextResponse.json({ error: "Apenas admins podem criar usuários" }, { status: 403 })

  const parsed = createUserSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos", issues: parsed.error.issues }, { status: 400 })
  }

  const existing = await prisma.user.findUnique({ where: { username: parsed.data.username } })
  if (existing) {
    return NextResponse.json({ error: "Usuário já existe" }, { status: 409 })
  }

  const newUser = await prisma.user.create({
    data: {
      username: parsed.data.username,
      name: parsed.data.name || parsed.data.username,
      avatar: parsed.data.avatar,
      passwordHash: hashSync(parsed.data.password, 10),
      role: parsed.data.role,
      apiKey: generateApiKey(),
    },
  })

  return NextResponse.json({ id: newUser.id, username: newUser.username, apiKey: newUser.apiKey }, { status: 201 })
}
