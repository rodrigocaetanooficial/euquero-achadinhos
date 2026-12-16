import { NextResponse } from "next/server"
import { authenticate } from "@/lib/auth-utils"

export async function POST(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  let body: { apiKey?: string; baseUrl?: string }
  try { body = await request.json() } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 })
  }

  const apiKey = (body.apiKey || "").trim()
  const baseUrl = (body.baseUrl || "").trim().replace(/\/$/, "")

  if (!apiKey) return NextResponse.json({ error: "API Key obrigatória" }, { status: 400 })
  if (!baseUrl) return NextResponse.json({ error: "URL Base obrigatória" }, { status: 400 })
  if (!/^https?:\/\//i.test(baseUrl)) {
    return NextResponse.json({ error: "URL Base inválida" }, { status: 400 })
  }

  const KNOWN_PROVIDERS: Record<string, { modelsUrl: string; parseModels: (data: unknown) => string[] }> = {
    openai: {
      modelsUrl: "https://api.openai.com/v1/models",
      parseModels: (d: any) => (d?.data || []).map((m: any) => m.id).filter((id: string) => id.startsWith("gpt")).sort(),
    },
    anthropic: {
      modelsUrl: "https://api.anthropic.com/v1/models",
      parseModels: (d: any) => (d?.data || []).map((m: any) => m.id).sort(),
    },
  }

  try {
    const known = Object.entries(KNOWN_PROVIDERS).find(([, v]) =>
      baseUrl.includes(v.modelsUrl.split("/v1")[0]?.replace("https://", "") || "")
    )
    const modelsUrl = known?.[1].modelsUrl || `${baseUrl}/models`
    const parseModels = known?.[1].parseModels || ((d: any) => (d?.data || []).map((m: any) => m.id).filter(Boolean).sort())

    const res = await fetch(modelsUrl, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(20000),
    })

    if (!res.ok) {
      const errBody = await res.text().catch(() => "")
      return NextResponse.json(
        { error: `Provedor respondeu HTTP ${res.status}`, detail: errBody.slice(0, 300) },
        { status: 502 }
      )
    }

    const data = await res.json()
    const models = parseModels(data)
    return NextResponse.json({ models, source: modelsUrl })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Erro desconhecido" },
      { status: 500 }
    )
  }
}
