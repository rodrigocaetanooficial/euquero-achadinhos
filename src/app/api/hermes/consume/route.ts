import { NextResponse } from "next/server"
import { readFile, writeFile } from "fs/promises"
import { join } from "path"
import { authenticate } from "@/lib/auth-utils"
import { isHermesEnabled } from "@/lib/hermes-config"
import { prisma } from "@/lib/prisma"
import {
  findNextPendingProduct,
  countPending,
  markPublished,
  isValidQueueShape,
  minIntervalBlock,
  type HermesQueue,
} from "@/lib/hermes-queue"

const QUEUE_DIR = process.env.HERMES_QUEUE_DIR || "/docker/hermes-queue"
const QUEUE_FILE = join(QUEUE_DIR, "daily.json")
const API_KEY = process.env.SHOPEE_PUBLISHER_API_KEY || ""

// Intervalo mínimo entre publicações automáticas (1 hora). Evita rajadas
// repetindo o mesmo produto dentro da janela, como num loop do consumidor.
const MIN_PUBLISH_INTERVAL_MS = 60 * 60 * 1000

async function readQueue(): Promise<HermesQueue | null> {
  try {
    const raw = await readFile(QUEUE_FILE, "utf-8")
    const parsed = JSON.parse(raw)
    if (!isValidQueueShape(parsed)) return null
    return parsed
  } catch {
    return null
  }
}

async function writeQueue(queue: HermesQueue) {
  await writeFile(QUEUE_FILE, JSON.stringify(queue, null, 2), "utf-8")
}

export async function POST(request: Request) {
  try {
    const authed = await authenticate(request)
    if (authed instanceof NextResponse) return authed

    if (!(await isHermesEnabled())) {
      return NextResponse.json({ ok: false, skipped: true, error: "Automação Hermes desativada nas configurações" })
    }

    const queue = await readQueue()
    if (!queue) {
      return NextResponse.json({ ok: false, error: "Nenhuma fila encontrada" }, { status: 404 })
    }

    const now = new Date()
    const next = findNextPendingProduct(queue, now)
    if (!next) {
      const pending = countPending(queue)
      const hasScheduled = queue.products.some(p => p.status === "pending" && p.scheduled_at)
      if (pending > 0 && hasScheduled) {
        const earliest = queue.products
          .filter(p => p.status === "pending" && p.scheduled_at)
          .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime())[0]
        const waitMin = Math.max(0, Math.round((new Date(earliest.scheduled_at!).getTime() - now.getTime()) / 60000))
        return NextResponse.json({ ok: false, error: `Aguardando agendamento (${waitMin}min)`, remaining: pending, next_at: earliest.scheduled_at })
      }
      return NextResponse.json({ ok: false, error: "Fila vazia" }, { status: 404 })
    }

    // Trava anti-rajada: recusa publicar se a última publicação automática
    // (source "hermes") saiu há menos de MIN_PUBLISH_INTERVAL_MS. A fonte de
    // verdade é o banco (ExecutionResult), não a fila — a fila foi exatamente
    // onde o loop de 23/11/2026 falhou por EACCES ao gravar.
    const lastAutoPublish = await prisma.execution.findFirst({
      where: {
        source: "hermes",
        results: { some: { status: "success", publishedUrl: { not: null } } },
      },
      orderBy: { createdAt: "desc" },
    })
    const intervalBlock = minIntervalBlock(
      lastAutoPublish?.createdAt ?? null,
      now,
      MIN_PUBLISH_INTERVAL_MS,
    )
    if (intervalBlock) {
      return NextResponse.json({
        ok: false,
        skipped: true,
        error: `Intervalo mínimo entre publicações (1h) não atingido: aguarde ${Math.ceil(intervalBlock.waitMs / 60000)}min`,
        last_published_at: intervalBlock.lastPublishedAt,
      })
    }

    const port = process.env.PORT || 3003

    const execRes = await fetch(`http://localhost:${port}/api/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({ url: next.url, source: "hermes" }),
      signal: AbortSignal.timeout(300000),
    })

    const execData = await execRes.json()

    if (execData.id) {
      const updated = markPublished(queue, next.url, execData.id)
      await writeQueue(updated)
    }

    const remaining = countPending(queue)

    return NextResponse.json({
      ok: true,
      product: next.name,
      executionId: execData.id,
      remaining,
    })
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 })
  }
}
