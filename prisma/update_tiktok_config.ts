import "dotenv/config"
import { prisma } from "../src/lib/prisma"

async function main() {
  const userId = "cc02062b-37a5-43c2-95ac-9535c233cc57" // admin user
  const platform = "tiktok"

  const userPlatform = await prisma.userPlatform.findUnique({
    where: {
      userId_platform: {
        userId,
        platform
      }
    }
  })

  let config: any = {}
  if (userPlatform && userPlatform.config) {
    try {
      config = JSON.parse(userPlatform.config)
    } catch {}
  }

  if (!config.fields) {
    config.fields = {}
  }

  config.fields.client_key = process.env.TIKTOK_CLIENT_KEY || ""
  config.fields.client_secret = process.env.TIKTOK_CLIENT_SECRET || ""

  const updated = await prisma.userPlatform.upsert({
    where: {
      userId_platform: {
        userId,
        platform
      }
    },
    update: {
      config: JSON.stringify(config)
    },
    create: {
      userId,
      platform,
      config: JSON.stringify(config),
      enabled: false
    }
  })

  console.log("Updated TikTok config successfully:", updated)
}

main().catch(console.error).finally(() => prisma.$disconnect())
