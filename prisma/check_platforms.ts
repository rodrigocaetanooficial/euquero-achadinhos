import "dotenv/config"
import { prisma } from "../src/lib/prisma"

async function main() {
  const users = await prisma.user.findMany({
    include: {
      platforms: true
    }
  })
  console.log("=== USERS & PLATFORMS ===")
  for (const u of users) {
    console.log(`User: ${u.id} | Username: ${u.username} | API Key: ${u.apiKey}`)
    for (const p of u.platforms) {
      console.log(`  Platform: ${p.platform} | Enabled: ${p.enabled} | Config: ${p.config}`)
    }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect())
