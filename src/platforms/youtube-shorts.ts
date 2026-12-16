import { PlatformDefinition } from './types'

const youtubeShorts: PlatformDefinition = {
  id: 'youtube-shorts',
  name: 'YouTube Shorts',
  color: '#FF0000',
  icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`,
  requiresVideo: true,
  configFields: [
    { key: "client_id", label: "Client ID", required: true },
    { key: "client_secret", label: "Client Secret", secret: true, required: true },
    { key: "access_token", label: "Access Token (OAuth2)", secret: true, required: true },
    { key: "refresh_token", label: "Refresh Token", secret: true, required: true },
    { key: "channel_id", label: "Channel ID (Opcional)" },
  ],
  videoCustomization: { supportsOverlay: true, supportsMusic: true },

  async publish(content, config) {
    const accessToken = config.access_token || ""
    const refreshToken = config.refresh_token || ""
    const clientId = config.client_id || ""
    const clientSecret = config.client_secret || ""

    if (!accessToken) {
      return { success: false, platform: "youtube-shorts", mediaType: "video", errorMessage: "YouTube Shorts não configurado (Access Token ausente)" }
    }

    if (!content.videoUrl) {
      return {
        success: false,
        platform: "youtube-shorts",
        mediaType: "video",
        errorMessage: "YouTube Shorts exige um vídeo (imagens estáticas não são suportadas)"
      }
    }

    // 1. Refresh OAuth2 Token
    let activeToken = accessToken
    if (refreshToken && clientId && clientSecret) {
      try {
        const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: refreshToken,
            grant_type: "refresh_token",
          }),
          signal: AbortSignal.timeout(15000),
        })
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json() as { access_token?: string }
          if (refreshData.access_token) {
            activeToken = refreshData.access_token
          }
        } else {
          const refreshErr = await refreshRes.text()
          console.warn("[youtube-shorts] token refresh failed status:", refreshRes.status, refreshErr)
        }
      } catch (err) {
        console.error("[youtube-shorts] token refresh connection failed:", err)
      }
    }

    // 2. Download temporary video file bytes
    let videoBuffer: Buffer
    try {
      const vidRes = await fetch(content.videoUrl, { signal: AbortSignal.timeout(60000) })
      if (!vidRes.ok) throw new Error(`HTTP ${vidRes.status} downloading temporary video`)
      videoBuffer = Buffer.from(await vidRes.arrayBuffer())
    } catch (err) {
      return {
        success: false,
        platform: "youtube-shorts",
        mediaType: "video",
        errorMessage: `Falha ao carregar arquivo de vídeo temporário: ${(err as Error).message}`
      }
    }

    // 3. Prepare metadata and initiate Resumable Upload
    const title = (content.title || "Achadinho Shopee").slice(0, 100)
    const description = `${content.intro || ""}\n\n${content.beneficios || ""}\n\n${content.cta || ""}\n\n${content.hashtags || ""}`.slice(0, 5000)

    try {
      const metadata = {
        snippet: {
          title,
          description,
          categoryId: "22", // People & Blogs
          tags: ["shorts", "shopee", "achadinhos"],
        },
        status: {
          privacyStatus: "public",
          selfDeclaredMadeForKids: false,
        }
      }

      const uploadInitRes = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${activeToken}`,
          "Content-Type": "application/json; charset=UTF-8",
          "X-Upload-Content-Length": String(videoBuffer.length),
          "X-Upload-Content-Type": "video/mp4",
        },
        body: JSON.stringify(metadata),
        signal: AbortSignal.timeout(30000),
      })

      if (!uploadInitRes.ok) {
        const errText = await uploadInitRes.text()
        return {
          success: false,
          platform: "youtube-shorts",
          mediaType: "video",
          errorMessage: `YouTube API upload init failed (${uploadInitRes.status}): ${errText.slice(0, 300)}`
        }
      }

      const uploadUrl = uploadInitRes.headers.get("Location")
      if (!uploadUrl) {
        return {
          success: false,
          platform: "youtube-shorts",
          mediaType: "video",
          errorMessage: "YouTube API Location header missing for resumable upload"
        }
      }

      // 4. PUT video bytes to Google upload URL
      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "video/mp4",
          "Content-Length": String(videoBuffer.length),
        },
        body: videoBuffer as any,
        signal: AbortSignal.timeout(180000), // 3min timeout
      })

      if (!uploadRes.ok) {
        const errText = await uploadRes.text()
        return {
          success: false,
          platform: "youtube-shorts",
          mediaType: "video",
          errorMessage: `YouTube upload chunk failed (${uploadRes.status}): ${errText.slice(0, 300)}`
        }
      }

      const uploadData = await uploadRes.json() as { id?: string }
      const videoId = uploadData.id || ""

      return {
        success: true,
        platform: "youtube-shorts",
        mediaType: "video",
        postId: videoId ? `https://youtube.com/shorts/${videoId}` : "",
      }
    } catch (e: unknown) {
      return {
        success: false,
        platform: "youtube-shorts",
        mediaType: "video",
        errorMessage: e instanceof Error ? e.message : "Erro desconhecido durante publicação no YouTube"
      }
    }
  },

  async testConnection(config) {
    const accessToken = config.access_token || ""
    const refreshToken = config.refresh_token || ""
    const clientId = config.client_id || ""
    const clientSecret = config.client_secret || ""

    if (!accessToken) return { ok: false, message: "Access Token não configurado" }

    let activeToken = accessToken
    if (refreshToken && clientId && clientSecret) {
      try {
        const refreshRes = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: clientId,
            client_secret: clientSecret,
            refresh_token: refreshToken,
            grant_type: "refresh_token",
          }),
          signal: AbortSignal.timeout(10000),
        })
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json() as { access_token?: string }
          if (refreshData.access_token) {
            activeToken = refreshData.access_token
          }
        }
      } catch {}
    }

    try {
      const res = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
        headers: { Authorization: `Bearer ${activeToken}` },
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) {
        return { ok: false, message: `YouTube API returned HTTP ${res.status}` }
      }
      const data = await res.json() as { items?: Array<{ snippet?: { title?: string } }> }
      const channelName = data.items?.[0]?.snippet?.title || "Canal YouTube"
      return { ok: true, message: `Conectado ao canal: ${channelName}` }
    } catch (err) {
      return { ok: false, message: `Erro de rede: ${(err as Error).message}` }
    }
  },
}

export default youtubeShorts
