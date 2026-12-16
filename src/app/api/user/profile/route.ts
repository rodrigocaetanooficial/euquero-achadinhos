import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { compare, hashSync } from "bcryptjs"

export async function PUT(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const body = await request.json()
  const { name, email, avatar, currentPassword, newPassword, language } = body

  const data: Record<string, any> = {}

  // Idioma padrao da conta (Configuracoes > Geral).
  if (language !== undefined) {
    if (language !== "pt" && language !== "en") {
      return NextResponse.json({ error: "Idioma inválido" }, { status: 400 })
    }
    data.language = language
  }

  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ error: "Nome é obrigatório" }, { status: 400 })
    }
    data.name = name.trim()
  }

  if (email !== undefined) {
    if (typeof email !== "string" || !email.includes("@")) {
      return NextResponse.json({ error: "Email inválido" }, { status: 400 })
    }
    data.email = email.trim()
  }

  if (avatar !== undefined) {
    if (avatar !== null && typeof avatar !== "string") {
      return NextResponse.json({ error: "Avatar inválido" }, { status: 400 })
    }
    data.avatar = avatar
  }

  if (currentPassword !== undefined || newPassword !== undefined) {
    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Informe a senha atual e a nova senha" }, { status: 400 })
    }
    if (typeof newPassword !== "string" || newPassword.length < 8) {
      return NextResponse.json({ error: "A nova senha deve ter pelo menos 8 caracteres" }, { status: 400 })
    }

    // Fetch full user record to check current password
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
    })

    if (!dbUser) {
      return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 })
    }

    const isValid = await compare(currentPassword, dbUser.passwordHash)
    if (!isValid) {
      return NextResponse.json({ error: "Senha atual incorreta" }, { status: 400 })
    }

    data.passwordHash = hashSync(newPassword, 10)
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "Nenhum dado fornecido para atualização" }, { status: 400 })
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data,
    select: { id: true, name: true, email: true, role: true, avatar: true },
  })

  return NextResponse.json(updated)
}
