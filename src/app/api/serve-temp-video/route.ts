import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import { getTempServeDir } from "@/lib/temp-utils"

const TEMP_DIR = getTempServeDir()

async function cleanupOldFiles() {
  try {
    if (!fs.existsSync(TEMP_DIR)) return
    const now = Date.now()
    const files = await fs.promises.readdir(TEMP_DIR)
    for (const f of files) {
      const p = path.join(TEMP_DIR, f)
      const s = await fs.promises.stat(p)
      if (now - s.mtimeMs > 3 * 60 * 60 * 1000) { // 3 hours
        await fs.promises.unlink(p).catch(() => {})
      }
    }
  } catch (e) {
    // Ignore cleanup errors
  }
}

export async function GET(request: NextRequest) {
  cleanupOldFiles() // Fire and forget
  const filename = request.nextUrl.searchParams.get("f")
  if (!filename || filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 })
  }

  const filePath = path.join(TEMP_DIR, filename)
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 })
  }

  const stat = fs.statSync(filePath)
  const stream = fs.createReadStream(filePath)

  // Convert Node.js Readable stream to Web ReadableStream for Next.js response
  const webStream = require('stream').Readable.toWeb(stream)

  const ext = path.extname(filename).toLowerCase()
  let contentType = "video/mp4"
  if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg"
  if (ext === ".png") contentType = "image/png"
  if (ext === ".webp") contentType = "image/webp"

  return new NextResponse(webStream, {
    headers: {
      "Content-Type": contentType,
      "Content-Length": stat.size.toString(),
      "Cache-Control": "no-store",
    },
  })
}
