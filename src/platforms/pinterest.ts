import { PlatformDefinition } from "./types"

const pinterest: PlatformDefinition = {
  id: "pinterest",
  name: "Pinterest",
  color: "#BD081C",
  icon: "",
  configFields: [
    { key: "access_token", label: "Access Token", secret: true, required: true },
    { key: "board_id", label: "Board ID", required: true },
  ],
  videoCustomization: { supportsOverlay: false, supportsMusic: false },

  async publish(content, config) {
    const accessToken = config.access_token || ""
    const boardId = config.board_id || ""
    if (!accessToken || !boardId) return { success: false, platform: "pinterest", mediaType: "image", errorMessage: "Pinterest não configurado" }
    if (!content.imageUrl) return { success: false, platform: "pinterest", mediaType: "image", errorMessage: "Produto sem imagem" }

    const description = `${content.intro}\n\n${content.beneficios}\n\n${content.cta}\n${content.hashtags || ""}`.replace(/\s+/g, " ").trim().slice(0, 500)

    try {
      const res = await fetch("https://api.pinterest.com/v5/pins", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          board_id: boardId,
          media_source: { source_type: "image_url", url: content.imageUrl },
          title: (content.title || "").slice(0, 100),
          description,
          link: content.shortUrl || content.affiliateLink || undefined,
        }),
        signal: AbortSignal.timeout(60000),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return { success: false, platform: "pinterest", mediaType: "image", errorMessage: err.message || `HTTP ${res.status}` }
      }
      const data = await res.json()
      return { success: true, platform: "pinterest", mediaType: "image", postId: data.id || "" }
    } catch (e: unknown) {
      return { success: false, platform: "pinterest", mediaType: "image", errorMessage: (e as Error).message }
    }
  },

  async testConnection(config) {
    const accessToken = config.access_token || ""
    if (!accessToken) return { ok: false, message: "Access Token não configurado" }
    try {
      const res = await fetch("https://api.pinterest.com/v5/user_account", { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10000) })
      return res.ok ? { ok: true, message: "Pinterest conectado" } : { ok: false, message: `HTTP ${res.status}` }
    } catch { return { ok: false, message: "Falha na conexão" } }
  },
}

export default pinterest
