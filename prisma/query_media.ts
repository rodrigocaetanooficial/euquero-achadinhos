import "dotenv/config"
import { prisma } from "../src/lib/prisma"

async function main() {
  const assets = await prisma.mediaAsset.findMany()
  console.log("=== MEDIA ASSETS ===")
  for (const asset of assets) {
    console.log(`ID: ${asset.id} | Name: ${asset.name} | Type: ${asset.type} | StorageKey: ${asset.storageKey}`)
  }
}

main().catch(console.error).finally(() => prisma.$disconnect())
