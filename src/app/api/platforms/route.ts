import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

export async function GET(request: Request) {
  let user
  try {
    user = await authenticate(request)
  } catch (e) {
    return NextResponse.json({ error: "Erro de autenticação" }, { status: 500 })
  }
  if (user instanceof NextResponse) return user

  try {
    const platforms = await prisma.userPlatform.findMany({
      where: { userId: user.id },
      orderBy: { platform: "asc" },
    })
    return NextResponse.json(platforms)
  } catch (e) {
    const msg = (e as Error).message
    console.error("[platforms GET]", msg)
    if (msg.includes("no such table") || msg.includes("no such column")) {
      return NextResponse.json({ error: "Schema DB desatualizado. Contate admin." }, { status: 500 })
    }
    return NextResponse.json({ error: msg || "Erro interno" }, { status: 500 })
  }
}
