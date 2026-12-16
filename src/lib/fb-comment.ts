import { prisma } from "@/lib/prisma"

/**
 * Auto-resposta comentário → DM no Facebook (mesma ideia do "quero" no
 * Instagram, que a SendPulse faz lá). A SendPulse NÃO expõe criação de gatilho
 * de comentário do Facebook via API (testado: nenhum endpoint interno existe),
 * então aqui o app varre os comentários dos próprios posts via Graph API e
 * responde: reply público + DM (private reply por comment_id).
 *
 * Disparado por /api/cron/facebook-comments (cron da VPS).
 */

const GRAPH = "https://graph.facebook.com/v22.0"
const KEYWORD = "quero"
// Variações de resposta pública (mesma lógica do Instagram: plataforma limita
// conta que responde sempre com o mesmo texto).
const PUBLIC_REPLIES = [
  "Enviei o link no seu direct! Confere lá 😊",
  "Prontinho! Acabei de te mandar no direct ✅",
  "Mandei no direct, dá uma olhada 👀",
]
const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3003").replace(/\/$/, "")

export function wantsLink(message: string | null | undefined): boolean {
  return Boolean(message && message.toLowerCase().includes(KEYWORD))
}

type FbComment = {
  id: string
  message?: string
  from?: { id?: string; name?: string }
  parent?: { id?: string } | null
}

type FbFeedItem = {
  id: string
  comments?: { data?: FbComment[] }
}

async function graph(path: string, token: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const sep = path.includes("?") ? "&" : "?"
  const res = await fetch(`${GRAPH}${path}${sep}access_token=${encodeURIComponent(token)}`, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    signal: AbortSignal.timeout(20000),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`Graph ${path.split("?")[0]} → ${res.status} ${text.slice(0, 200)}`)
  return text ? (JSON.parse(text) as Record<string, unknown>) : {}
}

/** Varre os comentários novos de todos os Facebook ligados e responde. */
export async function checkFacebookComments(): Promise<{ checked: number; replied: number; skipped: number }> {
  const rows = await prisma.userPlatform.findMany({ where: { platform: "facebook", enabled: true } })
  let checked = 0
  let replied = 0
  let skipped = 0

  for (const row of rows) {
    let fields: Record<string, string> = {}
    try {
      fields = ((JSON.parse(row.config || "{}").fields || {}) as Record<string, string>)
    } catch { /* config corrompido = plataforma não configurada */ }
    const token = fields.access_token || ""
    const pageId = fields.page_id || ""
    if (!token || !pageId) continue

    let feed: { data?: FbFeedItem[] } = {}
    try {
      feed = (await graph(`/${pageId}/feed?fields=id,comments.limit(100){id,message,from,parent}&limit=25`, token)) as { data?: FbFeedItem[] }
    } catch (e) {
      console.error(`[fb-comment] falha ao ler feed da página ${pageId}:`, (e as Error).message)
      continue
    }

    for (const post of feed.data || []) {
      for (const comment of post.comments?.data || []) {
        checked++
        // Só comentário de topo (não responde resposta) e nunca a própria página.
        if (comment.parent?.id) { skipped++; continue }
        if (comment.from?.id === pageId) { skipped++; continue }
        if (!wantsLink(comment.message)) { skipped++; continue }

        const already = await prisma.commentReply.findUnique({ where: { commentId: comment.id } })
        if (already) { skipped++; continue }

        // Vínculo post→link (só post publicado pelo app tem). Sem link, marca
        // como tratado para não reprocessar todo ciclo.
        const result = await prisma.executionResult.findFirst({
          where: { platform: "facebook", publishedUrl: post.id, status: "success" },
          include: { execution: { include: { link: true } } },
        })
        const shortCode = result?.execution?.link?.shortCode
        if (!shortCode) {
          await prisma.commentReply.create({ data: { platform: "facebook", commentId: comment.id, postId: post.id } }).catch(() => {})
          console.warn(`[fb-comment] comentário ${comment.id} no post ${post.id} sem link mapeado (post não publicado pelo app?)`)
          continue
        }
        const shortUrl = `${siteUrl}/${shortCode}`

        let sent = 0
        // Reply público no comentário.
        try {
          await graph(`/${comment.id}/comments`, token, {
            method: "POST",
            body: JSON.stringify({ message: PUBLIC_REPLIES[Math.floor(Math.random() * PUBLIC_REPLIES.length)] }),
          })
          sent++
        } catch (e) {
          console.error(`[fb-comment] reply público falhou (${comment.id}):`, (e as Error).message)
        }
        // DM (private reply) com o link.
        try {
          await graph(`/me/messages`, token, {
            method: "POST",
            body: JSON.stringify({
              recipient: { comment_id: comment.id },
              message: { text: `Olá! Aqui está o link do produto que você comentou: ${shortUrl}` },
            }),
          })
          sent++
        } catch (e) {
          console.error(`[fb-comment] DM falhou (${comment.id}):`, (e as Error).message)
        }

        if (sent > 0) {
          // Só marca como tratado se algo foi entregue; falha total tenta de
          // novo no próximo ciclo.
          await prisma.commentReply.create({ data: { platform: "facebook", commentId: comment.id, postId: post.id } }).catch(() => {})
          replied++
        }
      }
    }
  }

  return { checked, replied, skipped }
}
