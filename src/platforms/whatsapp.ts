import { PlatformDefinition } from "./types"
import path from "path"
import fs from "fs"

const VIDEO_DIR = process.env.MEDIA_STORAGE_PATH
  ? path.join(process.env.MEDIA_STORAGE_PATH, "video")
  : path.resolve(process.cwd(), "..", "..", "media", "video")

function stripDataUrlPrefix(media: string): string {
  const match = media.match(/^data:[^;]+;base64,(.+)$/)
  return match ? match[1] : media
}

function isDataUrl(url: string): boolean {
  return url.startsWith("data:")
}

function parseDataUrl(url: string): { mime: string; data: Buffer } | null {
  const match = url.match(/^data:([^;]+);base64,(.+)$/)
  if (!match) return null
  return { mime: match[1], data: Buffer.from(match[2], "base64") }
}

function serveUrl(apiBase: string, filename: string): string {
  return `${apiBase}/api/media/serve?file=${encodeURIComponent(filename)}`
}

async function saveVideoAndGetUrl(dataUrl: string, apiBase: string): Promise<string | null> {
  const parsed = parseDataUrl(dataUrl)
  if (!parsed) return null

  if (!fs.existsSync(VIDEO_DIR)) fs.mkdirSync(VIDEO_DIR, { recursive: true })

  const ext = parsed.mime.split("/")[1] || "mp4"
  const filename = `whatsapp_${Date.now()}.${ext}`
  const filePath = path.join(VIDEO_DIR, filename)

  fs.writeFileSync(filePath, parsed.data)

  return serveUrl(apiBase, filename)
}

const whatsapp: PlatformDefinition = {
  id: "whatsapp",
  name: "WhatsApp",
  color: "#25D366",
  icon: "",
  configFields: [
    { key: "api_key", label: "API Key", secret: true, required: true },
    { key: "api_url", label: "URL da API Evolution", placeholder: "http://localhost:8080" },
    { key: "group_id", label: "ID do Grupo", required: true },
  ],
  videoCustomization: { supportsOverlay: true, supportsMusic: true },

  async publish(content, config) {
    const apiKey = config.api_key || ""
    const apiUrl = (config.api_url || "http://127.0.0.1:8080").replace(/\/$/, "")
    const groupId = config.group_id || ""

    if (!apiKey) return { success: false, platform: "whatsapp", mediaType: "image", errorMessage: "API Key não configurada" }
    if (!groupId) return { success: false, platform: "whatsapp", mediaType: "image", errorMessage: "Group ID não configurado" }

    const priceFormatted = `R$ ${content.price.toFixed(2).replace(".", ",")}`
    const installment = content.price > 0 ? ` (10x de R$ ${(content.price / 10).toFixed(2).replace(".", ",")})` : ""
    const linkToShare = content.shortUrl || content.affiliateLink
    const caption = `*${content.intro}*\n\n*${content.title}*\nPreço: *${priceFormatted}*${installment}\n\n${content.beneficios}\n\n_${content.cta}_\n${linkToShare}\n.`

    let mediaType: "video" | "image" = "image"
    let mediaSource: string | null = ""

    if (content.hasVideo && content.videoUrl) {
      mediaType = "video"
      if (isDataUrl(content.videoUrl)) {
        // Save large video to disk and pass URL instead of base64.
        // Evolution API runs in Docker, so 127.0.0.1 won't reach the host.
        // The Docker bridge gateway reaches the host from inside containers.
        const selfUrl = "http://172.16.0.1:3003"
        const fileUrl = await saveVideoAndGetUrl(content.videoUrl, selfUrl)
        if (!fileUrl) {
          return { success: false, platform: "whatsapp", mediaType: "video", errorMessage: "Falha ao salvar vídeo para envio" }
        }
        mediaSource = fileUrl
      } else {
        mediaSource = stripDataUrlPrefix(content.videoUrl)
      }
    } else if (content.imageUrl) {
      mediaType = "image"
      mediaSource = content.imageUrl
    } else {
      return { success: false, platform: "whatsapp", mediaType: "image", errorMessage: "Nenhuma mídia disponível" }
    }

    if (!mediaSource) {
      return { success: false, platform: "whatsapp", mediaType, errorMessage: "Falha ao obter URL da mídia" }
    }

    try {
      const body = JSON.stringify({ number: groupId, mediatype: mediaType, media: mediaSource, caption })
      const res = await fetch(`${apiUrl}/message/sendMedia/euquero`, {
        method: "POST",
        headers: { apikey: apiKey, "Content-Type": "application/json" },
        body,
        signal: AbortSignal.timeout(60000),
      })
      if (!res.ok) {
        const text = await res.text().catch(() => "")
        console.error(`[whatsapp] HTTP ${res.status}: ${text.slice(0, 200)}`)
        return { success: false, platform: "whatsapp", mediaType, errorMessage: `HTTP ${res.status}: ${text.slice(0, 200)}` }
      }
      const data = await res.json()
      return { success: true, platform: "whatsapp", mediaType, postId: data.key?.id || "" }
    } catch (e: unknown) {
      console.error(`[whatsapp] error: ${(e as Error).message}`)
      return { success: false, platform: "whatsapp", mediaType, errorMessage: (e as Error).message }
    }
  },

  async testConnection(config) {
    const apiKey = config.api_key || ""
    const apiUrl = (config.api_url || "http://127.0.0.1:8080").replace(/\/$/, "")
    if (!apiKey) return { ok: false, message: "API Key não configurada" }
    try {
      const res = await fetch(`${apiUrl}/instance/connectionState/euquero`, {
        headers: { apikey: apiKey },
        signal: AbortSignal.timeout(10000),
      })
      return res.ok ? { ok: true, message: "WhatsApp conectado" } : { ok: false, message: `HTTP ${res.status}` }
    } catch { return { ok: false, message: "Falha na conexão" } }
  },
}

export default whatsapp
