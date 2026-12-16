import { execFile, execSync } from "child_process"
import { promisify } from "util"
import path from "path"
import fs from "fs"
import os from "os"

const execFileAsync = promisify(execFile)
const VIDEO_PROXY_URL = process.env.VIDEO_PROXY_URL || "http://127.0.0.1:3002"
const FFMPEG_PATH = process.env.FFMPEG_PATH || "ffmpeg"
const MEDIA_ROOT = process.env.MEDIA_STORAGE_PATH || path.resolve(process.cwd(), "..", "..", "media")
const SHOTSTACK_KEY = process.env.SHOTSTACK_API_KEY || ""
const SHOTSTACK_RENDER_URL = process.env.SHOTSTACK_RENDER_URL || "https://api.shotstack.io/edit/stage/render"

export type AspectRatio = "9:16" | "1:1" | "4:5" | "original"

export interface PlatformMedia {
  mediaType: "video" | "image"
  videoUrl?: string
  videoPath?: string
  imageUrl?: string
  imagePath?: string
  reason: string
}



export async function shotstackKenBurns(
  imageUrls: string[],
  audioUrl: string | null,
  productName: string,
  productPrice: number,
  outputDir: string,
  aspect: AspectRatio = "9:16",
  durationPerImage = 4,
): Promise<string | null> {
  if (!SHOTSTACK_KEY || imageUrls.length === 0) return null

  const dims = aspectDimensions(aspect)
  const w = dims?.width || 1080
  const h = dims?.height || 1920

  // Build professional template with text overlays
  const clips: any[] = []
  let currentTime = 0

  const priceFormatted = `R$ ${productPrice.toFixed(2).replace(".", ",")}`

  for (let i = 0; i < imageUrls.length; i++) {
    // Image clip with zoomIn
    clips.push({
      asset: { type: "image", src: imageUrls[i] },
      start: currentTime,
      length: durationPerImage,
      fit: "contain",
      position: "center",
      effect: "zoomIn",
    })

    // Product name overlay - appears 1s after start, stays until end
    clips.push({
      asset: {
        type: "html",
        html: `<div style="width:100%;height:100%;display:flex;align-items:flex-end;justify-content:center;padding-bottom:140px;font-family:Arial,sans-serif">
          <div style="background:linear-gradient(0deg,rgba(0,0,0,.85) 0%,rgba(0,0,0,.4) 70%,transparent 100%);padding:40px 32px 32px;border-radius:16px;text-align:center;max-width:90%">
            <p style="color:#fff;font-size:32px;font-weight:700;margin:0 0 8px;line-height:1.2;text-shadow:0 2px 8px rgba(0,0,0,.5)">${productName.replace(/['"]/g, "")}</p>
            <p style="color:#4ade80;font-size:42px;font-weight:900;margin:0;text-shadow:0 2px 8px rgba(0,0,0,.5)">${priceFormatted}</p>
          </div>
        </div>`,
        width: 1080,
        height: 1920,
      },
      start: currentTime + 0.5,
      length: durationPerImage - 0.5,
    })

    currentTime += durationPerImage
  }

  const output: any = {
    format: "mp4",
    resolution: "hd",
    size: { width: w, height: h },
    fps: 25,
  }

  const timeline: any = {
    background: "#1a1a2e",
    tracks: [{ clips }],
    cache: true,
  }

  if (audioUrl) {
    timeline.soundtrack = { src: audioUrl, effect: "fadeInFadeOut", volume: 0.8 }
  }

  const body = JSON.stringify({ timeline, output })

  try {
    const res = await fetch(SHOTSTACK_RENDER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": SHOTSTACK_KEY },
      body,
    })
    const data: any = await res.json()
    if (!data?.success || !data?.response?.id) {
      console.error("[shotstack] render failed:", data)
      return null
    }

    const renderId = data.response.id
    console.log(`[shotstack] render queued: ${renderId}`)

    // Poll until done
    for (let attempt = 0; attempt < 60; attempt++) {
      await new Promise(r => setTimeout(r, 5000))
      const statusUrl = SHOTSTACK_RENDER_URL.replace("/render", `/render/${renderId}`)
      const statusRes = await fetch(statusUrl, { headers: { "x-api-key": SHOTSTACK_KEY } })
      const statusData: any = await statusRes.json()
      const status = statusData?.response?.status

      if (status === "done") {
        const videoUrl = statusData.response.url
        console.log(`[shotstack] render complete: ${videoUrl}`)
        // Download to local
        const localPath = path.join(outputDir, `shotstack_${renderId}.mp4`)
        const vidRes = await fetch(videoUrl)
        const buf = Buffer.from(await vidRes.arrayBuffer())
        fs.writeFileSync(localPath, buf)
        return localPath
      }

      if (status === "failed") {
        console.error("[shotstack] render failed:", JSON.stringify(statusData).slice(0, 300))
        return null
      }
    }
    console.error("[shotstack] render timed out")
    return null
  } catch (e) {
    console.error(`[shotstack] error:`, (e as Error).message)
    return null
  }
}

function getVideoDimensions(filePath: string): { width: number; height: number } {
  try {
    const ffprobe = FFMPEG_PATH.replace("ffmpeg", "ffprobe")
    const out = execSync(`"${ffprobe}" -v error -select_streams v:0 -show_entries stream=width,height -of json "${filePath}"`, { encoding: "utf-8", timeout: 30000 })
    const data = JSON.parse(out.toString())
    const stream = data?.streams?.[0] || {}
    return { width: stream.width || 0, height: stream.height || 0 }
  } catch { return { width: 0, height: 0 } }
}

function aspectDimensions(aspect: AspectRatio): { width: number; height: number } | null {
  switch (aspect) {
    case "9:16": return { width: 1080, height: 1920 }
    case "1:1": return { width: 1080, height: 1080 }
    case "4:5": return { width: 1080, height: 1350 }
    case "original": return null
  }
}

function isSameAspect(w: number, h: number, aspect: AspectRatio): boolean {
  if (aspect === "original" || w === 0 || h === 0) return false
  const dims = aspectDimensions(aspect)
  if (!dims) return false
  const targetRatio = dims.height / dims.width
  return Math.abs((h / w - targetRatio) / targetRatio) <= 0.02
}

export function extractVideo(url: string): Promise<{ hasVideo: boolean; videoUrl: string }> {
  return fetch(`${VIDEO_PROXY_URL}/extract?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(30000) })
    .then(r => r.ok ? r.json() : { has_video: false, video_url: "" })
    .then(d => ({ hasVideo: d.has_video || false, videoUrl: d.video_url || "" }))
    .catch(() => ({ hasVideo: false, videoUrl: "" }))
}

export function proxyImageUrl(url: string | null): Promise<string | null> {
  return Promise.resolve(url ? `${VIDEO_PROXY_URL}/proxy-image-raw?url=${encodeURIComponent(url)}` : null)
}

export function imageUrlToLocal(url: string | null, outputDir: string): Promise<string | null> {
  if (!url) return Promise.resolve(null)
  return fetch(url, {
    signal: AbortSignal.timeout(30000),
    headers: { "User-Agent": "Mozilla/5.0" },
  }).then(async (res) => {
    if (!res.ok) return null
    const ct = res.headers.get("content-type") || ""
    const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg"
    const filePath = path.join(outputDir, `image.${ext}`)
    const buf = Buffer.from(await res.arrayBuffer())
    fs.writeFileSync(filePath, buf)
    return fs.existsSync(filePath) && fs.statSync(filePath).size > 0 ? filePath : null
  }).catch(() => null)
}

export function videoUrlToLocal(url: string | null, outputDir: string): Promise<string | null> {
  if (!url) return Promise.resolve(null)
  return fetch(url, {
    signal: AbortSignal.timeout(60000),
    headers: { "User-Agent": "Mozilla/5.0" },
  }).then(async (res) => {
    if (!res.ok) return null
    const ct = res.headers.get("content-type") || ""
    let ext = "mp4"
    if (ct.includes("webm")) ext = "webm"
    else if (ct.includes("ogg")) ext = "ogg"
    else if (ct.includes("quicktime")) ext = "mov"
    else {
      try {
        const u = new URL(url)
        const pathname = u.pathname
        const match = pathname.match(/\.(mp4|webm|mov|ogg|avi|mkv)$/i)
        if (match) ext = match[1].toLowerCase()
      } catch {}
    }
    const filePath = path.join(outputDir, `video.${ext}`)
    const buf = Buffer.from(await res.arrayBuffer())
    fs.writeFileSync(filePath, buf)
    return fs.existsSync(filePath) && fs.statSync(filePath).size > 0 ? filePath : null
  }).catch(() => null)
}

export function createTempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "shopee-pub-"))
}

export function cleanupDir(dir: string): void {
  try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
}

import { getTempServeDir } from "./temp-utils"

const TEMP_SERVE_DIR = getTempServeDir()

export function serveLocalVideo(localPath: string): string | null {
  try {
    if (!fs.existsSync(TEMP_SERVE_DIR)) fs.mkdirSync(TEMP_SERVE_DIR, { recursive: true })
    const ext = path.extname(localPath) || ".mp4"
    const serveName = `media_${Math.random().toString(36).slice(2)}${ext}`
    const servePath = path.join(TEMP_SERVE_DIR, serveName)
    fs.copyFileSync(localPath, servePath)
    
    let appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000"))
    if (!appUrl) return null
    if (!appUrl.startsWith("http")) {
      appUrl = appUrl.includes("localhost") || appUrl.match(/^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+/) ? `http://${appUrl}` : `https://${appUrl}`
    }
    return `${appUrl}/api/serve-temp-video?f=${serveName}`
  } catch (e) {
    console.error("[serveLocalVideo] failed:", e)
    return null
  }
}

export async function probeVideoFromUrl(url: string): Promise<{ width: number; height: number; durationMs: number } | null> {
  try {
    const ffprobe = FFMPEG_PATH.replace("ffmpeg", "ffprobe")
    const cmd = `"${ffprobe}" -v error -select_streams v:0 -show_entries stream=width,height -show_entries format=duration -of json "${url}"`
    const out = await execFileAsync(cmd, [], { shell: true, encoding: "utf-8", timeout: 30000 }) as { stdout: string }
    const data = JSON.parse(out.stdout || out.toString())
    const stream = data?.streams?.[0] || {}
    if (!stream.width || !stream.height) return null
    const durationSec = parseFloat(data?.format?.duration || "0")
    return { width: stream.width, height: stream.height, durationMs: Math.round(durationSec * 1000) }
  } catch { return null }
}

// Gera um JPEG de capa no MESMO aspecto do vídeo (foto do produto centrada,
// padding branco — fundo padrão de foto Shopee). A Meta rejeita cover_url cuja
// proporção difere do vídeo, então não basta mandar a foto crua.
export async function buildReelCover(imageUrl: string, videoW: number, videoH: number, workDir: string): Promise<string | null> {
  try {
    const imgPath = await imageUrlToLocal(imageUrl, workDir)
    if (!imgPath) return null
    const outPath = path.join(workDir, `cover_${Date.now()}.jpg`)
    // ponytail: padding branco cobre o caso comum (foto Shopee é quadrada/branca).
    // Se quiser fundo blur no lugar do branco, trocar pad=color=white por um
    // filter_complex com boxblur — mais CPU, não vale ainda.
    const filter = `scale=${videoW}:${videoH}:force_original_aspect_ratio=decrease,pad=${videoW}:${videoH}:(ow-iw)/2:(oh-ih)/2:color=white,setsar=1`
    await execFileAsync(FFMPEG_PATH, ["-y", "-i", imgPath, "-vf", filter, "-frames:v", "1", "-q:v", "3", outPath], { timeout: 60000 })
    if (!fs.existsSync(outPath) || fs.statSync(outPath).size === 0) return null
    return serveLocalVideo(outPath) // serveLocalVideo serve qualquer arquivo do temp dir
  } catch (e) {
    console.error("[buildReelCover] failed:", (e as Error).message)
    return null
  }
}

export async function processVideoAt(inputPath: string, outputDir: string, aspect: AspectRatio): Promise<string | null> {
  if (aspect === "original") return inputPath
  const dims = aspectDimensions(aspect)
  if (!dims) return inputPath

  const outputPath = path.join(outputDir, `processed_${dims.width}x${dims.height}.mp4`)
  const { width, height } = getVideoDimensions(inputPath)
  if (isSameAspect(width, height, aspect)) return inputPath

  const _sc = String.fromCharCode(59)
  const filterComplex = [
    `[0:v]scale=${dims.width}:${dims.height}:force_original_aspect_ratio=increase,crop=${dims.width}:${dims.height},boxblur=40:10[bg]`,
    _sc,
    `[0:v]scale=${dims.width}:${dims.height}:force_original_aspect_ratio=decrease[fg]`,
    _sc,
    `[bg][fg]overlay=(W-w)/2:(H-h)/2[out]`,
  ].join("")

  const cmd = [
    FFMPEG_PATH, "-y", "-i", inputPath,
    "-filter_complex", filterComplex,
    "-map", "[out]",
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "18",
    "-t", "15",
    "-pix_fmt", "yuv420p",
    outputPath,
  ]

  try {
    await execFileAsync(cmd[0], cmd.slice(1), { timeout: 600000 })
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) return outputPath
  } catch (e: any) {
    console.error(`[processVideoAt] ffmpeg failed: ${(e.stderr || e.message || "").toString().slice(-500)}`)
  }
  return null
}

export async function imageToVideo(localImagePath: string, outputDir: string): Promise<string | null> {
  return imageToVideoAt(localImagePath, outputDir, "9:16")
}

export async function imageToVideoAt(localImagePath: string, outputDir: string, aspect: AspectRatio): Promise<string | null> {
  let dims = aspectDimensions(aspect)
  if (!dims && aspect === "original") {
    const probe = getVideoDimensions(localImagePath)
    if (probe.width > 0 && probe.height > 0) dims = { width: probe.width, height: probe.height }
  }
  if (!dims) return null

  // Probe source image to calculate foreground dimensions for zoompan
  const srcProbe = getVideoDimensions(localImagePath)
  const fgw = srcProbe.width > 0 ? srcProbe.width : 1
  const fgh = srcProbe.height > 0 ? srcProbe.height : 1

  // Calculate foreground size after fitting within target (preserving aspect ratio)
  const scaleW = dims.width / fgw
  const scaleH = dims.height / fgh
  const scale = Math.min(scaleW, scaleH)
  const fgOutW = Math.round(fgw * scale)
  const fgOutH = Math.round(fgh * scale)

  const outputPath = path.join(outputDir, `from_image_${dims.width}x${dims.height}.mp4`)

  // Blurred background fills frame + static foreground centered
  const _semicolon = String.fromCharCode(59)
  const filterComplex = [
    `[0:v]scale=${dims.width}:${dims.height}:force_original_aspect_ratio=increase,crop=${dims.width}:${dims.height},boxblur=10:1[bg]`,
    _semicolon,
    `[0:v]scale=${fgOutW}:${fgOutH}[fg]`,
    _semicolon,
    `[bg][fg]overlay=(W-w)/2:(H-h)/2[out]`,
  ].join("")

  const cmd = [
    FFMPEG_PATH, "-y",
    "-loop", "1",
    "-i", localImagePath,
    "-filter_complex", filterComplex,
    "-map", "[out]",
    "-c:v", "libx264",
    "-t", "10",
    "-pix_fmt", "yuv420p",
    "-preset", "veryfast",
    "-crf", "18",
    outputPath,
  ]

  try {
    await execFileAsync(cmd[0], cmd.slice(1), { timeout: 120000 })
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) return outputPath
  } catch (e: any) {
    console.error(`[imageToVideo] ffmpeg failed: ${(e.stderr || e.message || "").toString().slice(-500)}`)
  }
  return null
}

export async function slideshowFromImages(
  localImagePaths: string[],
  outputDir: string,
  aspect: AspectRatio,
  secondsPerImage = 3,
): Promise<string | null> {
  if (localImagePaths.length === 0) return null
  if (localImagePaths.length === 1) return imageToVideoAt(localImagePaths[0], outputDir, aspect)

  let dims = aspectDimensions(aspect)
  if (!dims && aspect === "original") {
    const probe = getVideoDimensions(localImagePaths[0])
    if (probe.width > 0 && probe.height > 0) dims = { width: probe.width, height: probe.height }
  }
  if (!dims) return null

  const _semicolon = String.fromCharCode(59)
  const clipPaths: string[] = []

  for (let i = 0; i < localImagePaths.length; i++) {
    const probe = getVideoDimensions(localImagePaths[i])
    const fgw = probe.width > 0 ? probe.width : 1
    const fgh = probe.height > 0 ? probe.height : 1
    const scaleW = dims.width / fgw
    const scaleH = dims.height / fgh
    const scale = Math.min(scaleW, scaleH)
    const fgOutW = Math.round(fgw * scale)
    const fgOutH = Math.round(fgh * scale)

    const clipPath = path.join(outputDir, `clip_${i}.mp4`)
    const filterComplex = [
      `[0:v]scale=${dims.width}:${dims.height}:force_original_aspect_ratio=increase,crop=${dims.width}:${dims.height},boxblur=10:1[bg]`,
      _semicolon,
      `[0:v]scale=${fgOutW}:${fgOutH}[fg]`,
      _semicolon,
      `[bg][fg]overlay=(W-w)/2:(H-h)/2[out]`,
    ].join("")

    const cmd = [
      FFMPEG_PATH, "-y", "-loop", "1", "-i", localImagePaths[i],
      "-filter_complex", filterComplex, "-map", "[out]",
      "-c:v", "libx264", "-t", String(secondsPerImage),
      "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "18", clipPath,
    ]

    try {
      await execFileAsync(cmd[0], cmd.slice(1), { timeout: 120000 })
      if (fs.existsSync(clipPath) && fs.statSync(clipPath).size > 0) clipPaths.push(clipPath)
    } catch (e: any) {
      console.error(`[slideshow clip ${i}] ffmpeg failed: ${(e.stderr || e.message || "").toString().slice(-300)}`)
    }
  }

  if (clipPaths.length === 0) return null
  if (clipPaths.length === 1) return clipPaths[0]

  const concatListPath = path.join(outputDir, "concat.txt")
  const concatContent = clipPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join("\n")
  fs.writeFileSync(concatListPath, concatContent)

  const outputPath = path.join(outputDir, `slideshow_${dims.width}x${dims.height}.mp4`)
  const concatCmd = [FFMPEG_PATH, "-y", "-f", "concat", "-safe", "0", "-i", concatListPath, "-c", "copy", outputPath]

  try {
    await execFileAsync(concatCmd[0], concatCmd.slice(1), { timeout: 120000 })
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) return outputPath
  } catch (e: any) {
    console.error(`[slideshow concat] ffmpeg failed: ${(e.stderr || e.message || "").toString().slice(-300)}`)
  }
  return null
}

export async function mergeAudio(videoPath: string, audioPath: string, outputDir: string): Promise<string | null> {
  const outputPath = path.join(outputDir, `with_audio_${path.basename(videoPath)}`)
  const cmd = [FFMPEG_PATH, "-y", "-i", videoPath, "-i", audioPath, "-c:v", "copy", "-c:a", "aac", "-shortest", "-map", "0:v", "-map", "1:a", outputPath]
  try {
    await execFileAsync(cmd[0], cmd.slice(1), { timeout: 60000 })
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) return outputPath
  } catch (e: any) {
    console.error(`[mergeAudio] ffmpeg failed: ${(e.stderr || e.message || "").toString().slice(-300)}`)
  }
  return null
}

export async function applyOverlay(videoPath: string, overlayKey: string, outputDir: string): Promise<string | null> {
  const overlayPath = path.join(MEDIA_ROOT, "overlays", path.basename(overlayKey))
  if (!fs.existsSync(overlayPath)) {
    console.error(`[applyOverlay] overlay file not found: ${overlayPath}`)
    return null
  }

  const outputPath = path.join(outputDir, `overlay_${path.basename(videoPath)}`)
  
  const isVideoOverlay = overlayKey.match(/\.(mp4|webm|mov|ogg|avi|mkv)$/i)

  // Probe both video and overlay to calculate fit-within-aspect-ratio dimensions
  const vDims = getVideoDimensions(videoPath)
  const oDims = getVideoDimensions(overlayPath)
  let filterComplex = ""

  if (vDims.width > 0 && vDims.height > 0 && oDims.width > 0 && oDims.height > 0) {
    // Always scale overlay to match video HEIGHT (centered horizontally)
    const scaleH = vDims.height / oDims.height
    const ovW = Math.round(oDims.width * scaleH)
    const ovH = vDims.height

    if (isVideoOverlay) {
      filterComplex = [
        `[1:v]scale=${ovW}:${ovH},colorkey=0x000000:0.1:0.1[ck]`,
        `[0:v][ck]overlay=(W-w)/2:(H-h)/2:shortest=1[out]`,
      ].join(";")
    } else {
      filterComplex = [
        `[1:v]scale=${ovW}:${ovH}[ov]`,
        `[0:v][ov]overlay=(W-w)/2:(H-h)/2:format=auto[out]`,
      ].join(";")
    }
  } else {
    // Fallback: stretch to fit (original behavior)
    if (isVideoOverlay) {
      filterComplex = `[1:v]scale2ref=w=iw:h=ih[ov][base];[ov]colorkey=0x000000:0.1:0.1[ck];[base][ck]overlay=0:0:shortest=1[out]`
    } else {
      filterComplex = `[1:v]scale2ref=w=iw:h=ih[ov][base];[base][ov]overlay=0:0:format=auto[out]`
    }
  }

  const cmd = [
    FFMPEG_PATH, "-y",
    "-i", videoPath,
  ]
  if (isVideoOverlay) {
    // Loop the video overlay indefinitely so it covers longer ad videos
    cmd.push("-stream_loop", "-1")
  }
  cmd.push("-i", overlayPath)
  cmd.push(
    "-filter_complex", filterComplex,
    "-map", "[out]",
    "-map", "0:a?",
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "18",
    "-pix_fmt", "yuv420p",
    outputPath
  )

  try {
    await execFileAsync(cmd[0], cmd.slice(1), { timeout: 120000 })
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) return outputPath
  } catch (e: any) {
    console.error(`[applyOverlay] ffmpeg failed: ${(e.stderr || e.message || "").toString().slice(-300)}`)
  }
  return null
}

export async function applyImageOverlay(imagePath: string, overlayKey: string, outputDir: string): Promise<string | null> {
  const overlayPath = path.join(MEDIA_ROOT, "overlays", path.basename(overlayKey))
  if (!fs.existsSync(overlayPath)) {
    console.error(`[applyImageOverlay] overlay file not found: ${overlayPath}`)
    return null
  }

  const outputPath = path.join(outputDir, `overlay_${path.basename(imagePath)}`)

  // Probe both image and overlay to calculate fit-within-aspect-ratio dimensions
  const iDims = getVideoDimensions(imagePath)
  const oDims = getVideoDimensions(overlayPath)
  let filterComplex = ""

  if (iDims.width > 0 && iDims.height > 0 && oDims.width > 0 && oDims.height > 0) {
    // Always scale overlay to match image HEIGHT (centered horizontally)
    const scaleH = iDims.height / oDims.height
    const ovW = Math.round(oDims.width * scaleH)
    const ovH = iDims.height
    filterComplex = [
      `[1:v]scale=${ovW}:${ovH}[ov]`,
      `[0:v][ov]overlay=(W-w)/2:(H-h)/2:format=auto[out]`,
    ].join(";")
  } else {
    filterComplex = `[1:v]scale2ref=w=iw:h=ih[ov][base];[base][ov]overlay=0:0:format=auto[out]`
  }

  const cmd = [
    FFMPEG_PATH, "-y",
    "-i", imagePath,
    "-i", overlayPath,
    "-filter_complex", filterComplex,
    "-map", "[out]",
    outputPath,
  ]

  try {
    await execFileAsync(cmd[0], cmd.slice(1), { timeout: 60000 })
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) return outputPath
  } catch (e: any) {
    console.error(`[applyImageOverlay] ffmpeg failed: ${(e.stderr || e.message || "").toString().slice(-300)}`)
  }
  return null
}

export async function downloadVideo(videoUrl: string): Promise<string | null> {
  const res = await fetch(`${VIDEO_PROXY_URL}/download?url=${encodeURIComponent(videoUrl)}`, { signal: AbortSignal.timeout(120000) })
  if (!res.ok) return null
  const data = await res.json()
  return data?.filename || null
}

export async function resolvePlatformMedia(opts: {
  mediaStrategy?: "video_first" | "video_or_image" | "image_only"
  sourceHasVideo: boolean
  sourceVideoUrl: string
  sourceImageUrl: string | null
  sourceImagePath: string | null
  sourceImagePaths?: string[]
  sourceImageUrls?: string[]
  productName?: string
  productPrice?: number
  aspect: AspectRatio
  hasMusic: boolean
  hasOverlay: boolean
  convertVideo: boolean
  convertExistingVideo: boolean
  tempDir: string
  cache: Map<string, PlatformMedia>
}): Promise<PlatformMedia> {
  let mediaStrategy = opts.mediaStrategy
  if (!mediaStrategy) {
    if (opts.convertVideo) {
      mediaStrategy = "video_first"
    } else {
      mediaStrategy = "video_or_image"
    }
  }

  // A chave descreve só o que muda a MÍDIA BASE. Música e overlay entram depois,
  // sobre o resultado: dois canais que só diferem nisso (ex.: um com música e
  // outro sem, mesmo corte) compartilham a mesma base em vez de gerar de novo.
  const editFlag = opts.convertExistingVideo ? "edit" : (opts.hasMusic || opts.hasOverlay ? "effects" : "none")
  const cacheKey = `${mediaStrategy}|${opts.aspect}|${editFlag}`
  const cached = opts.cache.get(cacheKey)
  if (cached) return cached

  // 1. IMAGE ONLY STRATEGY
  if (mediaStrategy === "image_only") {
    if (opts.sourceImageUrl) {
      const result: PlatformMedia = { mediaType: "image", imageUrl: opts.sourceImageUrl, imagePath: opts.sourceImagePath || undefined, reason: "image passthrough (media strategy: image only)" }
      opts.cache.set(cacheKey, result)
      return result
    }
    return { mediaType: "image", reason: "no source image" }
  }

  // 2. STRATEGIES THAT PREFER EXISTING VIDEO (video_first or video_or_image)
  if (opts.sourceHasVideo && opts.sourceVideoUrl) {
    const hasEffects = opts.hasMusic || opts.hasOverlay
    // If we don't want to edit the existing video and there are no effects, pass it through as-is
    if (!opts.convertExistingVideo && !hasEffects) {
      const result: PlatformMedia = { mediaType: "video", videoUrl: opts.sourceVideoUrl, reason: "source video passthrough (edit existing video = OFF)" }
      opts.cache.set(cacheKey, result)
      return result
    }
    // If no effects and aspect is original, passthrough
    if (opts.aspect === "original" && !hasEffects) {
      const result: PlatformMedia = { mediaType: "video", videoUrl: opts.sourceVideoUrl, reason: "source video passthrough (original aspect & no effects)" }
      opts.cache.set(cacheKey, result)
      return result
    }

    // Try to check if already correct aspect and no effects, avoiding download/processing
    if (opts.aspect !== "original" && !hasEffects) {
      const dims = await probeVideoFromUrl(opts.sourceVideoUrl)
      if (dims && isSameAspect(dims.width, dims.height, opts.aspect)) {
        const result: PlatformMedia = { mediaType: "video", videoUrl: opts.sourceVideoUrl, reason: `source already ${opts.aspect}` }
        opts.cache.set(cacheKey, result)
        return result
      }
    }

    // Editing is enabled: download and process the existing video
    const filename = await downloadVideo(opts.sourceVideoUrl)
    if (filename) {
      const proxyBase = process.env.VIDEO_PROXY_URL || "http://127.0.0.1:3002"
      const serveUrl = `${proxyBase}/serve/${filename}`
      const localPath = await videoUrlToLocal(serveUrl, opts.tempDir).catch(() => null)
      if (localPath) {
        const processed = await processVideoAt(localPath, opts.tempDir, opts.aspect)
        if (processed) {
          if (processed === localPath) {
            if (!hasEffects) {
              const result: PlatformMedia = { mediaType: "video", videoUrl: opts.sourceVideoUrl, reason: `source matches aspect ratio (post-check)` }
              opts.cache.set(cacheKey, result)
              return result
            }
            const publicUrl = serveLocalVideo(processed) || ""
            const result: PlatformMedia = {
              mediaType: "video",
              videoUrl: publicUrl,
              videoPath: processed,
              reason: `video matching aspect prepared for effects (post-check)`,
            }
            opts.cache.set(cacheKey, result)
            return result
          }
          const publicUrl = serveLocalVideo(processed) || ""
          const result: PlatformMedia = {
            mediaType: "video",
            videoUrl: publicUrl,
            videoPath: processed,
            reason: `video edited to aspect ${opts.aspect}`,
          }
          opts.cache.set(cacheKey, result)
          return result
        }
      }
    }
    
    // If processing failed, fall back to image
    const result: PlatformMedia = { mediaType: "image", imageUrl: opts.sourceImageUrl || "", imagePath: opts.sourceImagePath || undefined, reason: "video processing failed, fallback image" }
    opts.cache.set(cacheKey, result)
    return result
  }

  // 3. NO EXISTING VIDEO: STRATEGY-SPECIFIC FALLBACKS
  // A. For video_first: generate video from images (slideshow)
  if (mediaStrategy === "video_first" && opts.sourceImagePath) {
    const aspect = opts.aspect
    const paths = (opts.sourceImagePaths && opts.sourceImagePaths.length > 1) ? opts.sourceImagePaths : [opts.sourceImagePath]

    let videoPath: string | null = null

    if (SHOTSTACK_KEY) {
      const imgUrls: string[] = []
      if (opts.sourceImageUrls && opts.sourceImageUrls.length > 0) {
        imgUrls.push(...opts.sourceImageUrls)
      } else if (opts.sourceImageUrl) {
        const orig = opts.sourceImageUrl.includes("proxy-image-raw?url=")
          ? decodeURIComponent(opts.sourceImageUrl.split("proxy-image-raw?url=")[1] || opts.sourceImageUrl)
          : opts.sourceImageUrl
        imgUrls.push(orig)
      }
      if (imgUrls.length > 0) {
        videoPath = await shotstackKenBurns(
          imgUrls, null,
          opts.productName || "Produto Shopee",
          opts.productPrice || 0,
          opts.tempDir, aspect,
        )
      }
    }

    if (!videoPath) {
      videoPath = paths.length > 1
        ? await slideshowFromImages(paths, opts.tempDir, aspect)
        : await imageToVideoAt(opts.sourceImagePath, opts.tempDir, aspect)
    }

    if (videoPath) {
      const publicUrl = serveLocalVideo(videoPath) || ""
      const result: PlatformMedia = {
        mediaType: "video",
        videoUrl: publicUrl,
        videoPath,
        reason: `${paths.length > 1 ? `slideshow(${paths.length}imgs)` : "image"}→${aspect} (generated video)`,
      }
      opts.cache.set(cacheKey, result)
      return result
    }
  }

  // B. For video_or_image OR fallback if slideshow generation failed: return static image
  if (opts.sourceImageUrl) {
    const result: PlatformMedia = {
      mediaType: "image",
      imageUrl: opts.sourceImageUrl,
      imagePath: opts.sourceImagePath || undefined,
      reason: mediaStrategy === "video_first" ? "image passthrough (slideshow generation failed)" : "image passthrough (media strategy: video_or_image, no video)"
    }
    opts.cache.set(cacheKey, result)
    return result
  }

  return { mediaType: "image", reason: "no source" }
}

export async function checkVideoHasAudio(videoPath: string): Promise<boolean> {
  try {
    const ffprobePath = process.env.FFMPEG_PATH
      ? path.join(path.dirname(process.env.FFMPEG_PATH), 'ffprobe')
      : 'ffprobe'

    const result = execSync(
      `"${ffprobePath}" -v quiet -select_streams a -show_entries stream=codec_type -of csv=p=0 "${videoPath}"`,
      { encoding: 'utf-8', timeout: 10000 }
    )
    return result.trim().includes('audio')
  } catch {
    return false
  }
}
