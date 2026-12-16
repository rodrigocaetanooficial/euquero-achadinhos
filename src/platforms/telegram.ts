import { PlatformDefinition } from "./types"

const telegram: PlatformDefinition = {
  id: "telegram",
  name: "Telegram",
  color: "#0088CC",
  icon: "",
  configFields: [
    { key: "bot_token", label: "Bot Token", secret: true, required: true },
    { key: "chat_id", label: "Chat ID / Channel", required: true },
  ],
  videoCustomization: { supportsOverlay: true, supportsMusic: true },

  async publish(content, config) {
    const botToken = config.bot_token || ""
    const chatId = config.chat_id || ""
    if (!botToken || !chatId) return { success: false, platform: "telegram", mediaType: "image", errorMessage: "Telegram não configurado" }

    const priceFormatted = `R$ ${content.price.toFixed(2).replace(".", ",")}`
    const linkToShare = content.shortUrl || content.affiliateLink
    const caption = `<b>${content.title}</b>\nPreço: <b>${priceFormatted}</b>\n\n${content.intro}\n\n${content.beneficios}\n\n${content.cta}\n👉 <a href="${linkToShare}">${linkToShare}</a>`

    const hasVideo = Boolean(content.hasVideo && content.videoUrl)
    const apiBase = `https://api.telegram.org/bot${botToken}`
    
    // Remove o proxy local da URL se existir, para baixar a imagem direto da Shopee
    let rawMediaSource = hasVideo ? content.videoUrl! : content.imageUrl
    if (rawMediaSource.includes("proxy-image-raw?url=")) {
      rawMediaSource = decodeURIComponent(rawMediaSource.split("proxy-image-raw?url=")[1] || rawMediaSource)
    }
    const mediaSource = rawMediaSource;
    const mediaType = hasVideo ? "video" : "image"
    if (!mediaSource || !mediaSource.trim()) {
      return { success: false, platform: "telegram", mediaType, errorMessage: `Link de mídia está vazio ou inválido` }
    }
    if (!mediaSource.startsWith("http://") && !mediaSource.startsWith("https://")) {
      return { success: false, platform: "telegram", mediaType, errorMessage: `Link de mídia inválido (sem protocolo): ${mediaSource}` }
    }

    try {
      const mediaResp = await fetch(mediaSource, { signal: AbortSignal.timeout(60000) })
      if (!mediaResp.ok) return { success: false, platform: "telegram", mediaType, errorMessage: `Falha ao baixar mídia: HTTP ${mediaResp.status}` }
      const buffer = Buffer.from(await mediaResp.arrayBuffer())

      const formData = new FormData()
      formData.append("chat_id", chatId)
      formData.append("caption", caption.slice(0, 1024))
      formData.append("parse_mode", "HTML")
      formData.append("disable_web_page_preview", "true")
      const blob = new Blob([buffer], { type: hasVideo ? "video/mp4" : "image/jpeg" })
      formData.append(hasVideo ? "video" : "photo", blob, `media_${Date.now()}.${hasVideo ? "mp4" : "jpg"}`)
      if (hasVideo) formData.append("supports_streaming", "true")

      const url = `${apiBase}/${hasVideo ? "sendVideo" : "sendPhoto"}`
      const res = await fetch(url, { method: "POST", body: formData, signal: AbortSignal.timeout(120000) })
      if (!res.ok) {
        const txt = await res.text().catch(() => "")
        return { success: false, platform: "telegram", mediaType, errorMessage: `HTTP ${res.status}: ${txt.slice(0, 200)}` }
      }
      const data = await res.json()
      return { success: true, platform: "telegram", mediaType, postId: String(data?.result?.message_id || "") }
    } catch (e: any) {
      const cause = e.cause ? e.cause.message : e.message;
      return { success: false, platform: "telegram", mediaType, errorMessage: `Falha na URL (${mediaSource}): ${cause}` }
    }
  },

  async testConnection(config) {
    const botToken = config.bot_token || ""
    const chatId = config.chat_id || ""
    if (!botToken) return { ok: false, message: "Bot Token não configurado" }
    if (!chatId) return { ok: false, message: "Chat ID não configurado" }
    
    try {
      // 1. Testa se o token é válido
      const res = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, { signal: AbortSignal.timeout(10000) })
      if (!res.ok) return { ok: false, message: `Token inválido (HTTP ${res.status})` }
      const data = await res.json()
      
      if (!data.ok) return { ok: false, message: "Token inválido" }

      // 2. Testa se o bot tem acesso ao chat_id (enviando uma ação de 'digitando', que não gera notificação)
      const chatRes = await fetch(`https://api.telegram.org/bot${botToken}/sendChatAction`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, action: "typing" }),
        signal: AbortSignal.timeout(10000)
      })

      if (!chatRes.ok) {
        const errorData = await chatRes.json().catch(() => ({}))
        return { ok: false, message: `Erro no Chat ID: ${errorData.description || 'Bot não está no canal ou ID incorreto'}` }
      }

      return { ok: true, message: `Bot @${data.result.username} conectado e com acesso ao canal!` }
    } catch (e: any) { 
      // Em caso de fetch failed, tenta capturar a causa real (DNS, Timeout, etc)
      const cause = e.cause ? e.cause.message : e.message;
      return { ok: false, message: `Erro de Rede (API Telegram inacessível): ${cause}` } 
    }
  },
}

export default telegram
