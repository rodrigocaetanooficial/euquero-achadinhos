import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

// GET /api/config/llm
export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const [promptRow, providersRow] = await Promise.all([
    prisma.systemConfig.findUnique({ where: { key: "llm_prompt" } }),
    prisma.systemConfig.findUnique({ where: { key: "llm_providers" } }),
  ])

  let prompt = { systemPrompt: "", userTemplate: "" }
  let providers: unknown[] = []

  try { if (promptRow) prompt = JSON.parse(promptRow.value) } catch {}
  try { if (providersRow) providers = JSON.parse(providersRow.value) } catch {}

  return NextResponse.json({ ...prompt, providers })
}

// POST /api/config/llm
export async function POST(request: Request) {
  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 })
  }

  const user = await authenticate(request)
  if (user instanceof NextResponse) return user
  if (user.role !== "admin") return NextResponse.json({ error: "Apenas admin" }, { status: 403 })

  const data = body as { systemPrompt?: string; userTemplate?: string; providers?: unknown[] }

  if (data.systemPrompt !== undefined || data.userTemplate !== undefined) {
    const current = await prisma.systemConfig.findUnique({ where: { key: "llm_prompt" } })
    let prompt: Record<string, string> = {}
    try { if (current) prompt = JSON.parse(current.value) } catch {}
    if (data.systemPrompt !== undefined) prompt.systemPrompt = data.systemPrompt
    if (data.userTemplate !== undefined) prompt.userTemplate = data.userTemplate
    await prisma.systemConfig.upsert({
      where: { key: "llm_prompt" },
      update: { value: JSON.stringify(prompt) },
      create: { key: "llm_prompt", value: JSON.stringify(prompt) },
    })
  }

  if (data.providers !== undefined) {
    await prisma.systemConfig.upsert({
      where: { key: "llm_providers" },
      update: { value: JSON.stringify(data.providers) },
      create: { key: "llm_providers", value: JSON.stringify(data.providers) },
    })
  }

  return NextResponse.json({ success: true })
}
