import { PlatformDefinition } from "./types"
import { probeVideoFromUrl, downloadVideo, processVideoAt, createTempDir, buildReelCover, type AspectRatio } from "@/lib/video"
import path from "path"
import os from "os"
import fs from "fs"
import crypto from "crypto"

import { getTempServeDir } from "@/lib/temp-utils"
import { graphHost } from "@/lib/utils"

const TEMP_SERVE_DIR = getTempServeDir()

function ensureServeDir() {
  if (!fs.existsSync(TEMP_SERVE_DIR)) fs.mkdirSync(TEMP_SERVE_DIR, { recursive: true })
}

function isNineBy16(width: number, height: number): boolean {
  return Math.abs(width / height - 9 / 16) <= 0.05
}

async function ensure916VideoUrl(sourceUrl: string): Promise<string> {
  const dims = await probeVideoFromUrl(sourceUrl).catch(() => null)
  if (dims && dims.width && dims.height && isNineBy16(dims.width, dims.height)) {
    return sourceUrl
  }

  console.log(`[instagram story] converting video to 9:16 (source: ${dims?.width || "?"}x${dims?.height || "?"})`)

  const filename = await downloadVideo(sourceUrl)
  if (!filename) {
    console.warn("[instagram story] could not download video for 9:16 conversion, using original")
    return sourceUrl
  }

  const proxyBase = process.env.VIDEO_PROXY_URL || "http://127.0.0.1:3002"
  const localVideoUrl = `${proxyBase}/serve/${filename}`

  const tempDir = createTempDir()
  try {
    const res = await fetch(localVideoUrl, { signal: AbortSignal.timeout(60000) })
    if (!res.ok) throw new Error(`fetch failed: ${res.status}`)
    if (!res.body) throw new Error(`fetch missing body`)
    const localInput = path.join(tempDir, "source.mp4")
    const { pipeline } = await import('stream/promises')
    const { Readable } = await import('stream')
    // @ts-expect-error Node.js Web Streams type mismatch
    await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(localInput))

    const processed = await processVideoAt(localInput, tempDir, "9:16" as AspectRatio)
    if (!processed) {
      console.warn("[instagram story] ffmpeg conversion failed, using original video")
      return sourceUrl
    }

    ensureServeDir()
    const serveName = `story_${crypto.randomBytes(8).toString("hex")}.mp4`
    const servePath = path.join(TEMP_SERVE_DIR, serveName)
    fs.copyFileSync(processed, servePath)

    let appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"))
    if (!appUrl) {
      console.warn("[instagram story] NEXT_PUBLIC_APP_URL not set, using original video")
      return sourceUrl
    }
    if (!appUrl.startsWith("http")) {
      appUrl = appUrl.includes("localhost") || appUrl.match(/^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+/) ? `http://${appUrl}` : `https://${appUrl}`
    }

    const publicUrl = `${appUrl}/api/serve-temp-video?f=${serveName}`
    console.log(`[instagram story] serving converted 9:16 video at ${publicUrl}`)
    return publicUrl
  } catch (e) {
    console.warn(`[instagram story] 9:16 conversion error: ${(e as Error).message}, using original`)
    return sourceUrl
  } finally {
    try {
      const files = fs.readdirSync(tempDir)
      for (const f of files) fs.unlinkSync(path.join(tempDir, f))
      fs.rmdirSync(tempDir)
    } catch {}
    try { await fetch(`${proxyBase}/delete?filename=${encodeURIComponent(filename)}`, { signal: AbortSignal.timeout(5000) }) } catch {}
  }
}

async function serveDataUriAsPublicUrl(dataUri: string | undefined | null): Promise<string | undefined> {
  if (!dataUri || !dataUri.startsWith("data:")) return dataUri || undefined
  const match = dataUri.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/)
  if (!match) return dataUri

  ensureServeDir()
  const mime = match[1]
  const base64Data = match[2]
  const ext = mime.includes("video") ? ".mp4" : mime.includes("png") ? ".png" : mime.includes("webp") ? ".webp" : ".jpg"
  const serveName = `media_${crypto.randomBytes(8).toString("hex")}${ext}`
  const servePath = path.join(TEMP_SERVE_DIR, serveName)
  
  fs.writeFileSync(servePath, Buffer.from(base64Data, "base64"))
  
  let appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"))
  if (!appUrl) {
    console.warn("[instagram] NEXT_PUBLIC_APP_URL and AUTH_URL not set, cannot serve data URI publicly")
    return dataUri
  }
  if (!appUrl.startsWith("http")) {
    appUrl = appUrl.includes("localhost") || appUrl.match(/^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+/) ? `http://${appUrl}` : `https://${appUrl}`
  }
  
  return `${appUrl}/api/serve-temp-video?f=${serveName}`
}

const instagram: PlatformDefinition = {
  id: "instagram",
  name: "Instagram Feed",
  color: "#E4405F",
  icon: "",
  configFields: [
    { key: "access_token", label: "Access Token", secret: true, required: true },
    { key: "ig_user_id", label: "Instagram User ID", required: true },
  ],
  videoCustomization: { supportsOverlay: true, supportsMusic: true },
  extraFeatures: [{ id: "stories", label: "Instagram Stories", type: "toggle", defaultValue: true }],

  async publish(content, config) {
    const token = config.access_token || ""
    const igUserId = config.ig_user_id || ""
    if (!igUserId || !token) return { success: false, platform: "instagram", mediaType: "image", errorMessage: "Instagram não configurado" }

    const caption = `${content.title}\n\n${content.intro}\n\n${content.beneficios}\n\n${content.cta}\n\n${content.hashtags || ""}`
    const finalVideoUrl = content.videoUrl ? await serveDataUriAsPublicUrl(content.videoUrl) : content.videoUrl;
    const finalImageUrl = content.imageUrl ? await serveDataUriAsPublicUrl(content.imageUrl) : content.imageUrl;

    const hasVideo = Boolean(content.hasVideo && finalVideoUrl)
    const mediaUrl = hasVideo ? finalVideoUrl : finalImageUrl
    const graphUrl = graphHost(token)
    const storiesEnabled = config.storiesEnabled !== "false"

    // fetch wrapper with retry/backoff for Graph API rate limiting.
    // On code=4 ("Application request limit reached") or code=32/17 (throttle),
    // wait and retry up to maxRetries times. Returns the final Response + raw text.
    async function graphFetch(url: string, init: RequestInit & { label?: string } = {}, maxRetries = 3): Promise<{ resp: Response; rawText: string }> {
      const { label: labelOpt, ...fetchInit } = init
      const label = labelOpt || "graph"
      let attempt = 0
      // eslint-disable-next-line no-constant-condition
      while (true) {
        attempt++
        const resp = await fetch(url, fetchInit)
        const rawText = await resp.text().catch(() => "")
        if (resp.status === 429 || resp.status === 400) {
          let parsed: { error?: { code?: number; message?: string; error_subcode?: number } } = {}
          try { parsed = JSON.parse(rawText) } catch {}
          const code = parsed.error?.code
          // code=4 -> Application request limit reached; 32/17 -> throttle-related
          const isRateLimit = resp.status === 429 || code === 4 || code === 32 || code === 17
          if (isRateLimit && attempt <= maxRetries) {
            // exponential backoff: 10s, 20s, 40s (capped)
            const waitMs = Math.min(10000 * Math.pow(2, attempt - 1), 60000)
            console.warn(`[instagram ${label}] rate limited (code=${code}, attempt ${attempt}/${maxRetries}), retrying in ${waitMs / 1000}s`)
            await new Promise(r => setTimeout(r, waitMs))
            continue
          }
        }
        return { resp, rawText }
      }
    }

    async function postContainer(opts: { mediaType: "REELS" | "STORIES" | null; caption: string | null; imageUrl?: string; videoUrl?: string; thumbOffsetMs?: number; coverUrl?: string; label: string }): Promise<{ ok: boolean; id?: string; error?: string; rawError?: string }> {
      const form = new FormData()
      form.append("access_token", token)
      if (opts.caption) form.append("caption", opts.caption)
      if (opts.mediaType) {
        form.append("media_type", opts.mediaType)
        if (opts.videoUrl) form.append("video_url", opts.videoUrl)
        else if (opts.imageUrl) form.append("image_url", opts.imageUrl)
        // Capa de Reels: cover_url (imagem por URL) tem prioridade; se ausente,
        // thumb_offset (ms) faz o Instagram extrair o frame desse ponto.
        if (opts.mediaType === "REELS") {
          if (opts.coverUrl) form.append("cover_url", opts.coverUrl)
          else if (typeof opts.thumbOffsetMs === "number" && opts.thumbOffsetMs > 0) {
            form.append("thumb_offset", String(Math.floor(opts.thumbOffsetMs)))
          }
        }
      } else {
        form.append("image_url", opts.imageUrl || mediaUrl || "")
      }

      const { resp, rawText } = await graphFetch(`${graphUrl}/${igUserId}/media`, { method: "POST", body: form, signal: AbortSignal.timeout(60000), label: opts.label })

      if (!resp.ok) {
        let parsed: { error?: { message?: string; type?: string; code?: number; error_subcode?: number; fbtrace_id?: string; error_user_msg?: string } } = {}
        try { parsed = JSON.parse(rawText) } catch {}
        const err = parsed.error || {}
        const detail = err.error_user_msg || err.message || rawText.slice(0, 300) || `HTTP ${resp.status}`
        const codePart = err.code ? ` [code=${err.code}${err.error_subcode ? "/" + err.error_subcode : ""}]` : ""
        console.error(`[instagram ${opts.label}] API error ${resp.status}${codePart}: ${detail} | trace=${err.fbtrace_id || "n/a"}`)
        console.error(`[instagram ${opts.label}] full response: ${rawText.slice(0, 500)}`)
        console.error(`[instagram ${opts.label}] params: media_type=${opts.mediaType}, video=${opts.videoUrl?.substring(0, 80)}, image=${opts.imageUrl?.substring(0, 80)}`)
        return { ok: false, error: `${detail}${codePart}`, rawError: rawText }
      }

      const data = JSON.parse(rawText)
      if (!data.id) return { ok: false, error: "Falha ao criar mídia" }
      return { ok: true, id: data.id }
    }

    async function waitForContainer(containerId: string, label: string, maxWaitMs = 90000): Promise<string> {
      const start = Date.now()
      // Backoff poll: 5s -> 10s -> 15s (capped). Cuts ~40% of status calls vs fixed 5s.
      const nextInterval = (elapsed: number) => (elapsed < 10000 ? 5000 : elapsed < 30000 ? 10000 : 15000)
      const statusUrl = `${graphUrl}/${containerId}?fields=status_code&access_token=${token}`
      while (Date.now() - start < maxWaitMs) {
        try {
          const { resp, rawText } = await graphFetch(statusUrl, { signal: AbortSignal.timeout(10000), label: `${label}-poll` })
          const data = JSON.parse(rawText)
          const code = data.status_code || data.status
          console.log(`[instagram ${label}] container ${containerId} status=${code} (poll ${Math.round((Date.now() - start) / 1000)}s)`)
          if (code === "FINISHED") return code
          if (!resp.ok || code === "ERROR" || code === "EXPIRED") {
            console.error(`[instagram ${label}] container failed: ${JSON.stringify(data)}`)
            return code || `HTTP ${resp.status}`
          }
        } catch (e) {
          console.warn(`[instagram ${label}] status poll failed: ${(e as Error).message}`)
        }
        await new Promise(r => setTimeout(r, nextInterval(Date.now() - start)))
      }
      return "TIMEOUT"
    }

    async function publishContainer(creationId: string, label: string): Promise<{ ok: boolean; id?: string; error?: string }> {
      const status = await waitForContainer(creationId, label)
      if (status !== "FINISHED") {
        console.error(`[instagram ${label}] container not ready (status=${status}), attempting publish anyway`)
      }
      const form = new FormData()
      form.append("creation_id", creationId)
      form.append("access_token", token)
      const { resp, rawText } = await graphFetch(`${graphUrl}/${igUserId}/media_publish`, { method: "POST", body: form, signal: AbortSignal.timeout(30000), label: `${label}-publish` })
      if (!resp.ok) {
        let parsed: { error?: { message?: string; code?: number; fbtrace_id?: string } } = {}
        try { parsed = JSON.parse(rawText) } catch {}
        const err = parsed.error || {}
        const detail = err.message || rawText.slice(0, 300) || `HTTP ${resp.status}`
        console.error(`[instagram ${label} publish] API error ${resp.status}: ${detail} | trace=${err.fbtrace_id || "n/a"}`)
        console.error(`[instagram ${label} publish] full response: ${rawText.slice(0, 500)}`)
        return { ok: false, error: `Falha ao publicar: ${detail}` }
      }
      const data = JSON.parse(rawText)
      return { ok: true, id: data.id }
    }

    try {
      // Feed post (Reels for video, image post for photo)
      // Capa: tenta a FOTO DO PRODUTO no mesmo aspecto do vídeo (cover_url);
      // se falhar, cai no frame do meio (thumb_offset) — nunca capa preta.
      let feedCoverUrl: string | undefined
      let feedThumbOffset: number | undefined
      if (hasVideo && mediaUrl) {
        const probe = await probeVideoFromUrl(mediaUrl).catch(() => null)
        if (probe && probe.width > 0 && probe.height > 0 && finalImageUrl) {
          const coverDir = createTempDir()
          try {
            feedCoverUrl = (await buildReelCover(finalImageUrl, probe.width, probe.height, coverDir)) || undefined
          } finally {
            try { for (const f of fs.readdirSync(coverDir)) fs.unlinkSync(path.join(coverDir, f)); fs.rmdirSync(coverDir) } catch {}
          }
        }
        if (!feedCoverUrl) {
          feedThumbOffset = probe && probe.durationMs > 0 ? Math.floor(probe.durationMs / 2) : 1000
        }
      }
      const feed = await postContainer({
        mediaType: hasVideo ? "REELS" : null,
        caption,
        videoUrl: hasVideo ? mediaUrl : undefined,
        imageUrl: hasVideo ? undefined : mediaUrl,
        coverUrl: feedCoverUrl,
        thumbOffsetMs: feedThumbOffset,
        label: "feed",
      })
      if (!feed.ok || !feed.id) {
        return { success: false, platform: "instagram", mediaType: "image", errorMessage: feed.error || "Falha ao criar mídia" }
      }

      const feedPublish = await publishContainer(feed.id, "feed")
      if (!feedPublish.ok) {
        return { success: false, platform: "instagram", mediaType: "image", errorMessage: feedPublish.error || "Falha ao publicar" }
      }

      // Stories post (independent, best-effort). Roda em segundo plano de
      // proposito: o vinculo post->link e gravado pelo chamador assim que esta
      // funcao retorna, entao um Story lento que nao pode mais deixar um post
      // ja publicado sem link — nem perder o vinculo se o processo reiniciar
      // durante o Story (foi o que aconteceu em producao).
      const postStory = async () => {
        try {
          let storyResult: { ok: boolean; id?: string; error?: string; rawError?: string }

          const storySource = content.storyVideoUrl || (hasVideo ? mediaUrl : "")

          if (storySource) {
            let storyVideoUrl: string | null = null
            try {
              storyVideoUrl = await Promise.race([
                ensure916VideoUrl(storySource),
                new Promise<null>((_, reject) => setTimeout(() => reject(new Error("ensure916 timeout")), 60000)),
              ])
            } catch (e) {
              console.warn(`[instagram story] ensure916VideoUrl failed: ${(e as Error).message}`)
            }

            if (storyVideoUrl) {
              storyResult = await postContainer({
                mediaType: "STORIES",
                caption: null,
                videoUrl: storyVideoUrl,
                label: "story",
              })
            } else {
              storyResult = await postContainer({
                mediaType: "STORIES",
                caption: null,
                videoUrl: storySource,
                label: "story-direct",
              })
            }

            // If video story fails, try with image as fallback
            if (!storyResult.ok && (finalImageUrl || mediaUrl)) {
              console.warn(`[instagram story] video story failed (${storyResult.error}), trying with image_url`)
              storyResult = await postContainer({
                mediaType: "STORIES",
                caption: null,
                imageUrl: finalImageUrl || mediaUrl,
                label: "story-image-fallback",
              })
            }
          } else {
            storyResult = await postContainer({
              mediaType: "STORIES",
              caption: null,
              imageUrl: finalImageUrl || mediaUrl,
              label: "story",
            })
          }

          if (storyResult.ok && storyResult.id) {
            // Stories polling capped at 60s to avoid hanging after feed already succeeded
            await publishContainer(storyResult.id, "story")
          } else {
            console.warn(`[instagram story] skipped: ${storyResult.error}`)
          }
        } catch (e) {
          console.warn(`[instagram story] exception: ${(e as Error).message}`)
        }
      }

      if (storiesEnabled) void postStory()

      return { success: true, platform: "instagram", mediaType: hasVideo ? "video" : "image", postId: feedPublish.id || feed.id }
    } catch (e: unknown) {
      return { success: false, platform: "instagram", mediaType: "image", errorMessage: (e as Error).message }
    }
  },

  async testConnection(config) {
    const token = config.access_token || ""
    if (!token) return { ok: false, message: "Access Token não configurado" }
    try {
      const res = await fetch(`${graphHost(token)}/me?access_token=${token}`, { signal: AbortSignal.timeout(10000) })
      return res.ok ? { ok: true, message: "Instagram conectado" } : { ok: false, message: `HTTP ${res.status}` }
    } catch { return { ok: false, message: "Falha na conexão" } }
  },
}

export default instagram
