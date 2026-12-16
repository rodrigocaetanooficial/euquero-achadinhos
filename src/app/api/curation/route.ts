import { NextResponse } from "next/server"
import { readFile, writeFile, rename } from "fs/promises"
import { join } from "path"
import { authenticate } from "@/lib/auth-utils"
import { curateWithAi, CURATION_AI_MAX_BONUS } from "@/lib/llm"

// O estado da curadoria mora no mesmo diretorio da fila diaria: e gerado
// pelo hermes_daily.py e lido pelo painel. Mantem simples de gravar
// atomicamente (escreve .tmp e renomeia) para o cron nunca ver um arquivo
// cortado no meio.
const QUEUE_DIR = process.env.HERMES_QUEUE_DIR || "/docker/hermes-queue"
const CURATION_FILE = join(QUEUE_DIR, "curation.json")

interface Candidate {
  url: string
  name: string
  category: string
  price: number
  image: string
  sales: number
  source: string
  score: number
  confidence: number
  breakdown: Record<string, number>
  reasons: string[]
  status: string
  manual_decision?: boolean
  rejected_by?: string
  feedback?: string
  analyzed_at: string
  ai?: {
    utility: number
    innovation: number
    visual_appeal: number
    social_potential: number
    editorial_fit: string
    reasons: string[]
    bonus: number
    max_bonus: number
  }
}

type State = { candidates: Candidate[] }

async function readState(): Promise<State> {
  try {
    const raw = await readFile(CURATION_FILE, "utf-8")
    const parsed = JSON.parse(raw)
    if (!parsed || !Array.isArray(parsed.candidates)) return { candidates: [] }
    return parsed
  } catch {
    return { candidates: [] }
  }
}

async function writeState(state: State) {
  const tmp = `${CURATION_FILE}.tmp`
  await writeFile(tmp, JSON.stringify(state, null, 2), "utf-8")
  await rename(tmp, CURATION_FILE)
}

export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const state = await readState()
  const status = new URL(request.url).searchParams.get("status")

  const candidates = status ? state.candidates.filter(c => c.status === status) : state.candidates
  const byStatus = (s: string) => state.candidates.filter(c => c.status === s).length

  const breakdownTotals: Record<string, number> = {}
  let breakdownCount = 0
  for (const c of state.candidates) {
    if (!c.breakdown || Object.keys(c.breakdown).length === 0) continue
    breakdownCount++
    for (const [k, v] of Object.entries(c.breakdown)) {
      breakdownTotals[k] = (breakdownTotals[k] || 0) + Number(v || 0)
    }
  }
  const breakdownAvg: Record<string, number> = {}
  for (const k of Object.keys(breakdownTotals)) {
    breakdownAvg[k] = breakdownCount ? Math.round((breakdownTotals[k] / breakdownCount) * 10) / 10 : 0
  }

  const analyzed = state.candidates.length
  const approvedPriority = byStatus("priority")
  const approved = byStatus("approved")
  const review = byStatus("review")
  const rejected = byStatus("rejected")
  // Score com IA = nota de regras + bonus da segunda opiniao, limitado a 100.
  const scoreWithAi = (c: Candidate) => Math.min(100, (c.score || 0) + (c.ai?.bonus || 0))
  const scoredWithAi = state.candidates.filter(c => scoreWithAi(c) > 0)

  return NextResponse.json({
    ok: true,
    candidates: candidates.map(c => ({ ...c, score_with_ai: scoreWithAi(c) })),
    stats: {
      analyzed,
      approved: approved + approvedPriority,
      rejected,
      review,
      queued: state.candidates.filter(c => ["queued", "scheduled", "published"].includes(c.status)).length,
      avg_score: scoredWithAi.length ? Math.round(scoredWithAi.reduce((s, c) => s + scoreWithAi(c), 0) / scoredWithAi.length) : 0,
      approval_rate: analyzed ? Math.round(((approved + approvedPriority) / analyzed) * 100) : 0,
      breakdown_avg: breakdownAvg,
      top_category: topCategory(state.candidates),
      top_rejected: topCategory(state.candidates.filter(c => c.status === "rejected")),
    },
  })
}

function topCategory(candidates: Candidate[]): { name: string; count: number } {
  const counts = new Map<string, number>()
  for (const c of candidates) {
    const key = c.category || "—"
    counts.set(key, (counts.get(key) || 0) + 1)
  }
  let best = { name: "—", count: 0 }
  for (const [name, count] of counts) {
    if (count > best.count) best = { name, count }
  }
  return best
}

// POST: decisao manual (aprovar / rejeitar / publicar agora) + feedback do admin.
export async function POST(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const body = await request.json().catch(() => null)
  const { url, action, reason, feedback } = body || {}

  if (!url || typeof url !== "string") {
    return NextResponse.json({ error: "URL do produto é obrigatória" }, { status: 400 })
  }

  const state = await readState()
  const candidate = state.candidates.find(c => c.url === url)
  if (!candidate) {
    return NextResponse.json({ error: "Produto não encontrado na curadoria" }, { status: 404 })
  }

  // Segunda opinião de IA (seção 15): complementa a nota de regras, nunca a
  // substitui. Só roda quando o pedido pede (ai=true) para não gastar LLM a
  // cada refresh da tela.
  if (body?.ai === true) {
    const verdict = await curateWithAi({
      name: candidate.name,
      price: Number(candidate.price) || 0,
      category: candidate.category,
      sales: Number(candidate.sales) || 0,
    })
    if (verdict) {
      candidate.ai = {
        ...verdict.verdict,
        bonus: verdict.bonus,
        max_bonus: CURATION_AI_MAX_BONUS,
      }
      await writeState(state)
    }
  }

  if (action === "approve" || action === "reject") {
    candidate.status = action === "approve" ? "approved" : "rejected"
    candidate.manual_decision = true
    candidate.rejected_by = action === "reject" ? user.username : undefined
    if (action === "reject" && reason) candidate.feedback = reason
    if (action === "approve" && feedback) candidate.feedback = feedback
    await writeState(state)
    return NextResponse.json({ ok: true, status: candidate.status })
  }

  if (action === "publish") {
    // Publicar agora = mandar para a fila do dia. O consumo em si continua
    // sendo feito pelo cron/consume; aqui so garantimos que o produto esteja
    // na fila com status pending, para o proximo tick pegar.
    const port = process.env.PORT || 3003
    const cookie = request.headers.get("cookie") || ""
    const res = await fetch(`http://localhost:${port}/api/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ url: candidate.url, source: "curation" }),
      signal: AbortSignal.timeout(300000),
    })
    const data = await res.json().catch(() => ({}))
    if (data?.id) {
      candidate.status = "published"
      candidate.manual_decision = true
      await writeState(state)
    }
    return NextResponse.json({ ok: Boolean(data?.id), executionId: data?.id, error: data?.error })
  }

  return NextResponse.json({ error: "Ação inválida" }, { status: 400 })
}
