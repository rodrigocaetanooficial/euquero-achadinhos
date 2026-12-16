import { randomUUID } from "crypto"

/**
 * Automação comentário → DM. Quem responde comentário é a SendPulse (o app da
 * Meta só funciona com contas de teste e não foi aprovado na revisão).
 *
 * Um post novo precisa do SEU gatilho e do SEU fluxo, porque:
 *  - o gatilho da SendPulse é preso a um post específico (media_ids);
 *  - o link do produto fica escrito dentro do fluxo, então cada post tem o seu.
 *
 * Este módulo cria os três a cada publicação: fluxo (cópia do modelo, com o
 * link trocado) → gatilho (palavra-chave + resposta pública) → vínculo.
 * Sem isso, post novo não responde nada (ou responderia o link do post antigo).
 */

const API = "https://login.sendpulse.com/api/instagram-service/bots"
const BOT_ID = "6ab435b03a96d38b280c4117"
// Fluxo-modelo: o que pede "me segue" antes de mandar o link.
const TEMPLATE_CHAIN_ID = "6ab435b23a96d38b280c4125"
const KEYWORD = "quero"
// Variações de resposta pública: o Instagram limita contas que respondem
// sempre com o mesmo texto.
const PUBLIC_REPLIES = [
  "Enviei o link no seu direct! Confere lá 😊",
  "Prontinho! Acabei de te mandar no direct ✅",
  "Mandei no direct, dá uma olhada 👀",
]
// ponytail: casa os links de produto que o app gera (example.com) e o link
// cru da Shopee usado no fluxo-modelo. Link novo fora desse padrão não é
// trocado — adicionar aqui se a origem mudar.
const LINK_IN_FLOW = /https?:\/\/(?:euquero\.us|s\.shopee\.com\.br)\/[^\s"'\\]+/g
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// Campos do modelo que não podem ser copiados (pertencem ao fluxo original).
const CHAIN_DROP_KEYS = [
  "_id", "created_at", "updated_at", "statistics", "draft", "triggers", "errors",
  "start_chains", "start_repeat_chains", "facebook_flow_id", "folder_id",
]

async function sp<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const key = process.env.SENDPULSE_API_KEY
  if (!key) throw new Error("SENDPULSE_API_KEY não configurada")
  const res = await fetch(`${API}/${BOT_ID}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`SendPulse ${method} ${path} → ${res.status} ${text.slice(0, 200)}`)
  return text ? (JSON.parse(text).data as T) : (null as T)
}

// Cada cópia precisa de UUIDs próprios: o modelo já está em uso no fluxo do
// post anterior, e UUID repetido faz a SendPulse recusar ("Error saving flow").
// O mesmo UUID antigo vira sempre o mesmo novo (botões apontam para blocos).
function freshUuids(value: unknown, map: Map<string, string>): unknown {
  if (Array.isArray(value)) return value.map((v) => freshUuids(v, map))
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) out[k] = freshUuids(v, map)
    return out
  }
  if (typeof value === "string" && UUID_RE.test(value)) {
    if (!map.has(value)) map.set(value, randomUUID())
    return map.get(value)!
  }
  return value
}

function idOf(obj: { _id?: string; id?: string }): string {
  return obj._id || obj.id || ""
}

/**
 * Cria gatilho + fluxo do post publicado. Nunca lança: falha aqui não pode
 * derrubar a publicação. Retorna null quando não cria (já existe ou sem chave).
 */
export async function setupCommentAutomation(opts: {
  mediaId: string
  link: string
  label?: string | null
}): Promise<{ triggerId: string; chainId: string } | null> {
  const { mediaId, link, label } = opts
  if (!process.env.SENDPULSE_API_KEY) {
    console.warn("[sendpulse] SENDPULSE_API_KEY ausente — automação de comentário não criada")
    return null
  }
  if (!mediaId || !link) {
    console.warn(`[sendpulse] post ${mediaId || "?"} sem link mapeado — automação não criada`)
    return null
  }

  try {
    // Reexecução do mesmo post não pode gerar gatilho duplicado.
    // A listagem vem embrulhada em { list: [...] }.
    const existing = await sp<{ list?: Array<{ media_ids?: string[] }> }>("GET", "/triggers?size=200")
    if ((existing?.list || []).some((t) => (t.media_ids || []).includes(mediaId))) {
      console.log(`[sendpulse] post ${mediaId} já tem gatilho — nada a fazer`)
      return null
    }

    const name = `Comentário: ${KEYWORD}${label ? ` — ${label}` : ""}`.slice(0, 120)
    const template = await sp<Record<string, unknown>>("GET", `/chains/${TEMPLATE_CHAIN_ID}`)
    const cleaned: Record<string, unknown> = { ...template }
    for (const k of CHAIN_DROP_KEYS) delete cleaned[k]
    cleaned.name = name
    cleaned.status = 1
    const chainBody = JSON.parse(
      JSON.stringify(freshUuids(cleaned, new Map())).replace(LINK_IN_FLOW, link)
    )

    const chain = await sp<{ _id?: string; id?: string }>("POST", "/chains", chainBody)
    const chainId = idOf(chain)
    if (!chainId) throw new Error("fluxo criado sem id")

    try {
      const trigger = await sp<{ _id?: string; id?: string }>("POST", "/triggers", {
        // 11 = comentário em post/reel, 10 = comentário em live (verificado no
        // painel: cada código cai na sua seção de gatilhos). O antigo 5 cria um
        // gatilho que aparece fora dessas seções e NÃO dispara em comentário de
        // post — foi o que fez o primeiro post publicado não responder nada.
        type: 11,
        name,
        status: 1,
        keywords: [KEYWORD],
        keywords_search_type: 2,
        media_ids: [mediaId],
        execution: { type: "minutes", value: 5 },
        is_public_reply: true,
        replies: PUBLIC_REPLIES,
      })
      const triggerId = idOf(trigger)
      if (!triggerId) throw new Error("gatilho criado sem id")

      // O vínculo é uma chamada própria; sem ela o painel mostra
      // "não está conectado a nenhum fluxo" e nada dispara.
      await sp("POST", `/triggers/${triggerId}/chains/${chainId}`)
      console.log(`[sendpulse] automação do post ${mediaId} criada (gatilho ${triggerId}, fluxo ${chainId})`)
      return { triggerId, chainId }
    } catch (e) {
      await sp("DELETE", `/chains/${chainId}`).catch(() => {})
      throw e
    }
  } catch (e) {
    console.error(`[sendpulse] falha ao criar automação do post ${mediaId}:`, (e as Error).message)
    return null
  }
}
