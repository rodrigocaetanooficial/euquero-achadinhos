import { PlatformDefinition, PublishContent, PublishResult } from './types'
import { activeTikTokToken } from '@/lib/tiktok-token'

const tiktok: PlatformDefinition = {
  id: 'tiktok',
  name: 'TikTok',
  color: '#000000',
  icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/></svg>`,
  requiresVideo: true,
  configFields: [
    { key: 'access_token', label: 'Access Token', secret: true, required: true },
    { key: 'client_key', label: 'Client Key', required: true },
    { key: 'client_secret', label: 'Client Secret', secret: true, required: true },
    { key: 'open_id', label: 'Open ID', required: true },
  ],
  videoCustomization: { supportsOverlay: true, supportsMusic: true },
  async publish(content: PublishContent, config: Record<string, string>): Promise<PublishResult> {
    if (!content.videoUrl) {
      return {
        success: false,
        platform: 'tiktok',
        mediaType: 'video',
        errorMessage: 'O TikTok exige um vídeo (imagens estáticas não são suportadas).'
      }
    }

    // 1. Refresh token if refresh credentials are provided
    const activeToken = await activeTikTokToken(config)

    // 2. Download temporary video file bytes
    let videoBuffer: Buffer
    try {
      const vidRes = await fetch(content.videoUrl, { signal: AbortSignal.timeout(60000) })
      if (!vidRes.ok) throw new Error(`HTTP ${vidRes.status}`)
      videoBuffer = Buffer.from(await vidRes.arrayBuffer())
    } catch (err) {
      return {
        success: false,
        platform: 'tiktok',
        mediaType: 'video',
        errorMessage: `Falha ao carregar vídeo temporário: ${(err as Error).message}`
      }
    }
    const videoSize = videoBuffer.length

    // 3. Initialize post upload
    const caption = `${content.intro}\n\n${content.cta}\n\n${content.hashtags}`.trim()
    const initUrl = "https://open.tiktokapis.com/v2/post/publish/video/init/"

    // Opções escolhidas pelo criador na tela de confirmação (diretrizes da TikTok).
    // Sem elas, mantém o comportamento antigo: pede público e cai para SELF_ONLY
    // quando o app ainda não passou pela auditoria do Direct Post.
    const postInfo = (privacyLevel: string) => ({
      title: caption,
      privacy_level: privacyLevel,
      disable_duet: config.disable_duet === "true",
      disable_stitch: config.disable_stitch === "true",
      disable_comment: config.disable_comment === "true",
      brand_content_toggle: config.brand_content === "true",
      brand_organic_toggle: config.brand_organic === "true",
    })

    let initData: any
    try {
      let privacyLevel = config.privacy_level || "PUBLIC_TO_EVERYONE"
      let initRes = await fetch(initUrl, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${activeToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          post_info: postInfo(privacyLevel),
          source_info: {
            source: "FILE_UPLOAD",
            video_size: videoSize,
            chunk_size: videoSize,
            total_chunk_count: 1
          }
        }),
        signal: AbortSignal.timeout(30000),
      })

      let initText = ""
      if (!initRes.ok) {
        initText = await initRes.text()
        let parsedErr: any
        try {
          parsedErr = JSON.parse(initText)
        } catch {}

        const isUnaudited = parsedErr?.error?.code === "unaudited_client_can_only_post_to_private_accounts"
        if (isUnaudited) {
          console.warn("[tiktok] Client is unaudited (app not reviewed by TikTok). Retrying with privacy_level = SELF_ONLY")
          privacyLevel = "SELF_ONLY"
          initRes = await fetch(initUrl, {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${activeToken}`,
              "Content-Type": "application/json; charset=UTF-8",
            },
            body: JSON.stringify({
              post_info: postInfo(privacyLevel),
              source_info: {
                source: "FILE_UPLOAD",
                video_size: videoSize,
                chunk_size: videoSize,
                total_chunk_count: 1
              }
            }),
            signal: AbortSignal.timeout(30000),
          })

          if (!initRes.ok) {
            initText = await initRes.text()
            console.error("[tiktok] SELF_ONLY retry also failed", initRes.status, initText)
          } else {
            initData = await initRes.json()
            console.info("[tiktok] SELF_ONLY retry succeeded — post will be visible only to the creator")
          }
        }
      } else {
        initData = await initRes.json()
      }

      if (!initRes.ok) {
        let parsedFinal: any
        try { parsedFinal = JSON.parse(initText) } catch {}
        const isStillUnaudited = parsedFinal?.error?.code === "unaudited_client_can_only_post_to_private_accounts"
        const helpMsg = isStillUnaudited
          ? " Seu app do TikTok ainda não foi revisado. Acesse https://developers.tiktok.com/app e solicite a revisão do produto Content Posting API para postar publicamente."
          : ""
        return {
          success: false,
          platform: 'tiktok',
          mediaType: 'video',
          errorMessage: `Falha ao inicializar post no TikTok (HTTP ${initRes.status}): ${initText.slice(0, 300)}${helpMsg}`
        }
      }

      if (initData && initData.error && initData.error.code !== "ok") {
        return {
          success: false,
          platform: 'tiktok',
          mediaType: 'video',
          errorMessage: `Erro de API do TikTok na inicialização: ${initData.error.message || initData.error.code}`
        }
      }
    } catch (e: any) {
      return {
        success: false,
        platform: 'tiktok',
        mediaType: 'video',
        errorMessage: `Conexão falhou na inicialização do post: ${e.message || e}`
      }
    }

    const uploadUrl = initData.data?.upload_url
    const publishId = initData.data?.publish_id

    if (!uploadUrl || !publishId) {
      return {
        success: false,
        platform: 'tiktok',
        mediaType: 'video',
        errorMessage: `Resposta da API do TikTok inválida (faltando upload_url ou publish_id)`
      }
    }

    // 4. Media upload (PUT bytes to uploadUrl)
    try {
      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "video/mp4",
          "Content-Range": `bytes 0-${videoSize - 1}/${videoSize}`,
        },
        body: new Uint8Array(videoBuffer),
        signal: AbortSignal.timeout(120000),
      })

      if (!uploadRes.ok) {
        const errText = await uploadRes.text()
        return {
          success: false,
          platform: 'tiktok',
          mediaType: 'video',
          errorMessage: `Falha no upload do vídeo para o TikTok (HTTP ${uploadRes.status}): ${errText.slice(0, 300)}`
        }
      }
    } catch (e: any) {
      return {
        success: false,
        platform: 'tiktok',
        mediaType: 'video',
        errorMessage: `Erro de conexão no upload do vídeo: ${e.message || e}`
      }
    }

    return {
      success: true,
      platform: 'tiktok',
      mediaType: 'video',
      postId: publishId
    }
  },
  async testConnection(config: Record<string, string>): Promise<{ ok: boolean; message: string }> {
    const accessToken = config.access_token || ""

    if (!accessToken) {
      return { ok: false, message: "Token de acesso ausente" }
    }

    const activeToken = await activeTikTokToken(config, 10000)

    try {
      const res = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name", {
        headers: {
          "Authorization": `Bearer ${activeToken}`
        },
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) {
        const errTxt = await res.text()
        return { ok: false, message: `API retornou erro HTTP ${res.status}: ${errTxt.slice(0, 100)}` }
      }
      const data = await res.json()
      if (data.error && data.error.code !== "ok") {
        return { ok: false, message: `Erro da API TikTok: ${data.error.message || data.error.code}` }
      }
      const user = data.data?.user || {}
      const displayName = user.display_name || "Usuário TikTok"
      return { ok: true, message: `Conectado com sucesso como: ${displayName}` }
    } catch (e: any) {
      return { ok: false, message: `Erro de conexão: ${e.message || e}` }
    }
  },
}

export default tiktok
