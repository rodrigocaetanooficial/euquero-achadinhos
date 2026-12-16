import dotenv from "dotenv"
dotenv.config()

import { PrismaClient } from "@prisma/client"
import { hashSync } from "bcryptjs"
import { randomBytes } from "crypto"

const prisma = new PrismaClient()

function generateApiKey(): string {
  return "spk_live_" + randomBytes(16).toString("hex")
}

async function main() {
  console.log("Seeding database...")

  const adminApiKey = process.env.ADMIN_API_KEY || generateApiKey()
  const adminPassword = process.env.ADMIN_PASSWORD || randomBytes(9).toString("base64url")
  const admin = await prisma.user.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      username: "admin",
      name: "Administrador",
      email: "admin@shopee-publisher.com",
      passwordHash: hashSync(adminPassword, 10),
      role: "admin",
      apiKey: adminApiKey,
    },
  })
  console.log(`  Admin: admin / ${adminPassword} | API Key: ${adminApiKey}`)

  const userApiKey = generateApiKey()
  const editorPassword = process.env.EDITOR_PASSWORD || randomBytes(9).toString("base64url")
  await prisma.user.upsert({
    where: { username: "editor" },
    update: {},
    create: {
      username: "editor",
      name: "Editor",
      email: "editor@shopee-publisher.com",
      passwordHash: hashSync(editorPassword, 10),
      role: "user",
      apiKey: userApiKey,
    },
  })
  console.log(`  User:  editor / ${editorPassword} | API Key: ${userApiKey}`)

  const platforms = ["shopee", "whatsapp", "facebook", "instagram", "telegram", "tiktok", "pinterest", "youtube-shorts"]
  for (const platform of platforms) {
    await prisma.userPlatform.upsert({
      where: { userId_platform: { userId: admin.id, platform } },
      update: {},
      create: {
        userId: admin.id,
        platform,
        enabled: ["whatsapp", "facebook", "instagram", "tiktok"].includes(platform),
      },
    })
  }
  console.log(`  ${platforms.length} platforms seeded`)

  await prisma.systemConfig.upsert({
    where: { key: "app_name" },
    update: {},
    create: { key: "app_name", value: "Shopee Publisher" },
  })
  await prisma.systemConfig.upsert({
    where: { key: "short_domain" },
    update: {},
    create: { key: "short_domain", value: "spub.cc" },
  })

  console.log("Seed complete!")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
