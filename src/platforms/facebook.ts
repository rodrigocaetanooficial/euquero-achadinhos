import { PlatformDefinition } from "./types"

const facebook: PlatformDefinition = {
  id: "facebook",
  name: "Facebook Feed",
  color: "#1877F2",
  icon: "",
  configFields: [
    { key: "access_token", label: "Access Token", secret: true, required: true },
    { key: "page_id", label: "Page ID", required: true },
  ],
  videoCustomization: { supportsOverlay: true, supportsMusic: true },

  async publish(content, config) {
    const token = config.access_token || ""
    const pageId = config.page_id || ""
    if (!pageId || !token) return { success: false, platform: "facebook", mediaType: "image", errorMessage: "Facebook não configurado" }

    const linkToShare = content.shortUrl || content.affiliateLink
    const message = `${content.title}\n\n${content.intro}\n\n${content.beneficios}\n\n${content.cta}\n${linkToShare}`
    const hasVideo = Boolean(content.hasVideo && content.videoUrl)
    const graphUrl = "https://graph.facebook.com/v22.0"

    let rawMediaSource = hasVideo ? content.videoUrl! : content.imageUrl
    if (rawMediaSource.includes("proxy-image-raw?url=")) {
      rawMediaSource = decodeURIComponent(rawMediaSource.split("proxy-image-raw?url=")[1] || rawMediaSource)
    }
    const mediaSource = rawMediaSource
    const mediaType = hasVideo ? "video" : "image"

    if (!mediaSource || !mediaSource.trim()) {
      return { success: false, platform: "facebook", mediaType, errorMessage: "Link de mídia está vazio ou inválido" }
    }

    try {
      const mediaResp = await fetch(mediaSource, { signal: AbortSignal.timeout(60000) })
      if (!mediaResp.ok) {
        return { success: false, platform: "facebook", mediaType, errorMessage: `Falha ao baixar mídia: HTTP ${mediaResp.status}` }
      }
      const buffer = Buffer.from(await mediaResp.arrayBuffer())
      const blob = new Blob([buffer], { type: hasVideo ? "video/mp4" : "image/jpeg" })

      const formData = new FormData()
      formData.append("access_token", token)
      let url: string
      if (hasVideo) {
        url = `${graphUrl}/${pageId}/videos`
        formData.append("source", blob, `video_${Date.now()}.mp4`)
        formData.append("description", message)
      } else {
        url = `${graphUrl}/${pageId}/photos`
        formData.append("source", blob, `photo_${Date.now()}.jpg`)
        formData.append("message", message)
      }
      const res = await fetch(url, { method: "POST", body: formData, signal: AbortSignal.timeout(120000) })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        return { success: false, platform: "facebook", mediaType, errorMessage: err.error?.message || `HTTP ${res.status}` }
      }
      const data = await res.json()
      return { success: true, platform: "facebook", mediaType, postId: data.id || "" }
    } catch (e: unknown) {
      return { success: false, platform: "facebook", mediaType, errorMessage: (e as Error).message }
    }
  },

  async testConnection(config) {
    const token = config.access_token || ""
    if (!token) return { ok: false, message: "Access Token não configurado" }
    try {
      const res = await fetch(`https://graph.facebook.com/v22.0/me?access_token=${token}`, { signal: AbortSignal.timeout(10000) })
      return res.ok ? { ok: true, message: "Facebook conectado" } : { ok: false, message: `HTTP ${res.status}` }
    } catch { return { ok: false, message: "Falha na conexão" } }
  },
}

export default facebook
