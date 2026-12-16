import { NextResponse } from "next/server"
import path from "path"
import fs from "fs"
import { Readable } from "stream"
import { findMediaFile, parseRange } from "@/lib/media-storage"
const MIME_MAP: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".mov": "video/quicktime",
  ".avi": "video/x-msvideo",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".bmp": "image/bmp",
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const file = searchParams.get("file")
  if (!file) return NextResponse.json({ error: "Missing file" }, { status: 400 })

  const filePath = findMediaFile(file)
  if (!filePath) {
    return NextResponse.json(
      { error: "Arquivo não encontrado no servidor", file: path.basename(file) },
      { status: 404 }
    )
  }

  const stat = fs.statSync(filePath)
  const contentType = MIME_MAP[path.extname(filePath).toLowerCase()] || "application/octet-stream"
  const baseHeaders: Record<string, string> = {
    "Content-Type": contentType,
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=86400",
    "Last-Modified": stat.mtime.toUTCString(),
  }

  // Vídeo/áudio no navegador manda Range; sem 206 o player não busca nem
  // avança o tempo (o quadro de prévia também não aparece).
  const parsed = parseRange(request.headers.get("range"), stat.size)
  if (parsed === "invalid") {
    return new NextResponse(null, {
      status: 416,
      headers: { ...baseHeaders, "Content-Range": `bytes */${stat.size}` },
    })
  }
  if (parsed) {
    const stream = fs.createReadStream(filePath, { start: parsed.start, end: parsed.end })
    return new NextResponse(Readable.toWeb(stream) as unknown as ReadableStream, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${parsed.start}-${parsed.end}/${stat.size}`,
        "Content-Length": String(parsed.end - parsed.start + 1),
      },
    })
  }

  const stream = fs.createReadStream(filePath)
  return new NextResponse(Readable.toWeb(stream) as unknown as ReadableStream, {
    status: 200,
    headers: { ...baseHeaders, "Content-Length": String(stat.size) },
  })
}
