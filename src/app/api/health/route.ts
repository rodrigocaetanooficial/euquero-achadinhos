import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

// Endpoint PÚBLICO de liveness (usado pelo deploy e por monitores externos).
// Não cria usuário, não devolve config: este arquivo já criou um usuário com
// senha fixa a cada chamada — qualquer um podia garantir um login no app.
export async function GET() {
  const checks: Record<string, string> = {}
  let ok = true

  try {
    await prisma.user.count()
    checks.db = "ok"
  } catch (e) {
    checks.db = `error: ${(e as Error).message.slice(0, 100)}`
    ok = false
  }

  try {
    await prisma.error.count()
    checks.error_table = "ok"
  } catch (e) {
    checks.error_table = "missing"
  }

  try {
    await prisma.systemConfig.count()
    checks.config_table = "ok"
  } catch (e) {
    checks.config_table = "missing"
  }

  try {
    await prisma.userPlatform.count()
    checks.platforms_table = "ok"
  } catch (e) {
    checks.platforms_table = "missing"
  }

  return NextResponse.json(
    { ok, checks, timestamp: new Date().toISOString() },
    { status: ok ? 200 : 503 },
  )
}
