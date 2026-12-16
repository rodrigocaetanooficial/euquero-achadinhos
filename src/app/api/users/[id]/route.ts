import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { hashSync } from "bcryptjs"
import { z } from "zod"

const updateSchema = z.object({
  name: z.string().optional(),
  avatar: z.string().optional(),
  role: z.enum(["admin", "user"]).optional(),
  enabled: z.boolean().optional(),
  password: z.string().min(8).optional(),
})

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  let body: unknown
  try { body = await request.json() } catch { return NextResponse.json({ error: "Body inválido" }, { status: 400 }) }

  const user = await authenticate(request)
  if (user instanceof NextResponse) return user
  if (user.role !== "admin") return NextResponse.json({ error: "Acesso negado" }, { status: 403 })

  const { id } = await params
  const target = await prisma.user.findUnique({ where: { id } })
  if (!target) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 })

  const parsed = updateSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })

  const data: Record<string, unknown> = {}
  if (parsed.data.name !== undefined) data.name = parsed.data.name
  if (parsed.data.avatar !== undefined) data.avatar = parsed.data.avatar
  if (parsed.data.role !== undefined) data.role = parsed.data.role
  if (parsed.data.enabled !== undefined) data.enabled = parsed.data.enabled
  if (parsed.data.password) data.passwordHash = hashSync(parsed.data.password, 10)

  await prisma.user.update({ where: { id }, data })

  return NextResponse.json({ success: true })
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user
  if (user.role !== "admin") return NextResponse.json({ error: "Acesso negado" }, { status: 403 })

  const { id } = await params

  const target = await prisma.user.findUnique({ where: { id } })
  if (!target) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 })
  if (target.role === "admin") return NextResponse.json({ error: "Não é possível excluir um admin" }, { status: 403 })

  await prisma.user.delete({ where: { id } })

  return NextResponse.json({ success: true })
}
