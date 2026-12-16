import { NextResponse } from "next/server"
import { readFile, writeFile } from "fs/promises"
import { join } from "path"
import { authenticate } from "@/lib/auth-utils"
import { isHermesEnabled } from "@/lib/hermes-config"

const QUEUE_DIR = process.env.HERMES_QUEUE_DIR || "/docker/hermes-queue"
const QUEUE_FILE = join(QUEUE_DIR, "daily.json")

async function readQueue() {
  try {
    const raw = await readFile(QUEUE_FILE, "utf-8")
    return JSON.parse(raw)
  } catch {
    return null
  }
}

async function writeQueue(queue: any) {
  await writeFile(QUEUE_FILE, JSON.stringify(queue, null, 2), "utf-8")
}

export async function GET(request: Request) {
  const authed = await authenticate(request)
  if (authed instanceof NextResponse) return authed

  const queue = await readQueue()
  if (!queue) {
    return NextResponse.json({ ok: false, error: "Nenhuma fila encontrada" }, { status: 404 })
  }
  const pending = queue.products?.filter((p: any) => p.status === "pending") || []
  const published = queue.products?.filter((p: any) => p.status === "published") || []
  return NextResponse.json({
    ok: true,
    date: queue.date,
    generated_at: queue.generated_at,
    total: queue.products?.length || 0,
    pending: pending.length,
    published: published.length,
    products: pending,
  })
}

export async function POST(request: Request) {
  try {
    const authed = await authenticate(request)
    if (authed instanceof NextResponse) return authed

    const body = await request.json()
    const { action, productName, url } = body

    if (!(await isHermesEnabled())) {
      return NextResponse.json({ ok: false, skipped: true, error: "Automação Hermes desativada nas configurações" })
    }

    const queue = await readQueue()
    if (!queue) {
      return NextResponse.json({ ok: false, error: "Nenhuma fila encontrada" }, { status: 404 })
    }

    if (action === "consume") {
      const product = queue.products?.find(
        (p: any) => p.status === "pending" && p.url === url
      )
      if (product) {
        product.status = "published"
        product.published_at = new Date().toISOString()
        await writeQueue(queue)
      }
      return NextResponse.json({ ok: true, remaining: queue.products?.filter((p: any) => p.status === "pending").length || 0 })
    }

    if (action === "consume_next") {
      const next = queue.products?.find((p: any) => p.status === "pending")
      if (next) {
        next.status = "published"
        next.published_at = new Date().toISOString()
        await writeQueue(queue)
        return NextResponse.json({ ok: true, product: next })
      }
      return NextResponse.json({ ok: false, error: "Fila vazia" }, { status: 404 })
    }

    return NextResponse.json({ ok: false, error: "Ação inválida" }, { status: 400 })
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 })
  }
}
