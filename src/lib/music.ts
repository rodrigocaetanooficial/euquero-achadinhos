import path from "path"
import fs from "fs"
import { prisma } from "@/lib/prisma"

const MEDIA_DIR = process.env.MEDIA_STORAGE_PATH 
  ? path.join(process.env.MEDIA_STORAGE_PATH, "music") 
  : path.resolve(process.cwd(), "..", "..", "media", "music")

export async function resolveMusicPath(musicFileId: string): Promise<string | null> {
  const allAssets = await prisma.mediaAsset.findMany({
    where: { type: "music" },
    orderBy: { createdAt: "desc" },
  })

  if (allAssets.length === 0) return null

  if (!musicFileId || musicFileId === "random") {
    const random = allAssets[Math.floor(Math.random() * allAssets.length)]
    musicFileId = random.storageKey
  }

  const asset = allAssets.find((a) => a.storageKey === musicFileId)
  if (!asset) return null

  const filePath = path.join(MEDIA_DIR, asset.storageKey)
  if (fs.existsSync(filePath)) return filePath
  return null
}
