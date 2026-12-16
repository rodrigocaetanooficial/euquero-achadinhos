import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { mediaRoots, isMediaFileMissing } from "@/lib/media-storage"
import path from "path"
import fs from "fs"

// Raiz onde os uploads novos são gravados (a primeira candidata).
const MEDIA_ROOT = mediaRoots()[0]

function getStorageDir(type: string): string {
  return path.join(MEDIA_ROOT, type === "overlay" ? "overlays" : "music")
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

function getDuration(filePath: string): Promise<string> {
  return new Promise((resolve) => {
    try {
      const { execSync } = require("child_process")
      const out = execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${filePath}"`, { timeout: 5000 }).toString().trim()
      const secs = Math.floor(parseFloat(out) || 0)
      const m = Math.floor(secs / 60)
      const s = secs % 60
      resolve(`${m}:${String(s).padStart(2, "0")}`)
    } catch {
      resolve("0:00")
    }
  })
}

function getImageDimensions(buf: Buffer): string | null {
  // PNG: width/height at bytes 16-23
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const w = buf.readUInt32BE(16)
    const h = buf.readUInt32BE(20)
    return `${w}x${h}`
  }
  // JPEG: need to scan for SOF marker
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2
    while (offset < buf.length - 1) {
      if (buf[offset] !== 0xff) break
      const marker = buf[offset + 1]
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const h = buf.readUInt16BE(offset + 5)
        const w = buf.readUInt16BE(offset + 7)
        return `${w}x${h}`
      }
      const segLen = buf.readUInt16BE(offset + 2)
      offset += 2 + segLen
    }
  }
  return null
}

// GET /api/media?type=music|overlay
export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const { searchParams } = new URL(request.url)
  const type = searchParams.get("type") || "music"

  const assets = await prisma.mediaAsset.findMany({
    where: { userId: user.id, type },
    orderBy: { createdAt: "desc" },
  })

  // `missing` avisa a UI que a linha existe mas o arquivo não está no disco,
  // para a biblioteca mostrar "arquivo ausente" em vez de um card vazio.
  return NextResponse.json({
    assets: assets.map((a) => ({ ...a, missing: isMediaFileMissing(a.storageKey) })),
  })
}

// POST /api/media?type=music|overlay  (multipart form)
export async function POST(request: Request) {
  try {
    const user = await authenticate(request)
    if (user instanceof NextResponse) return user

    const { searchParams } = new URL(request.url)
    const type = searchParams.get("type") || "music"

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file) return NextResponse.json({ error: "Arquivo não enviado" }, { status: 400 })

    const storageDir = getStorageDir(type)
    ensureDir(storageDir)

    const ext = file.name.split(".").pop() || (type === "overlay" ? "png" : "mp3")
    const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
    const filePath = path.join(storageDir, filename)

    const buf = Buffer.from(await file.arrayBuffer())
    fs.writeFileSync(filePath, buf)

    let duration: string | null = null
    let dimensions: string | null = null

    if (type === "overlay") {
      dimensions = getImageDimensions(buf)
    } else {
      try { duration = await getDuration(filePath) } catch {}
    }

    const asset = await prisma.mediaAsset.create({
      data: {
        userId: user.id,
        type,
        name: file.name.replace(/\.[^.]+$/, ""),
        size: buf.length,
        mimeType: file.type || null,
        duration,
        dimensions,
        storageKey: filename,
      },
    })

    return NextResponse.json({ asset })
  } catch (e) {
    console.error("[media/upload]", e)
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

// DELETE /api/media?id=xxx
export async function DELETE(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })

  const asset = await prisma.mediaAsset.findUnique({ where: { id } })
  if (!asset) return NextResponse.json({ error: "Asset não encontrado" }, { status: 404 })
  if (asset.userId !== user.id) return NextResponse.json({ error: "Não autorizado" }, { status: 403 })

  const storageDir = getStorageDir(asset.type)
  const filePath = path.join(storageDir, asset.storageKey)
  try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath) } catch {}

  await prisma.mediaAsset.delete({ where: { id } })

  return NextResponse.json({ success: true })
}
