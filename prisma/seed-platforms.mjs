import { PrismaClient } from "@prisma/client"
import { PrismaLibSQL } from "@prisma/adapter-libsql"
import { createClient } from "@libsql/client"

const url = process.env.DATABASE_URL || "file:./dev.db"
const authToken = process.env.TURSO_AUTH_TOKEN

let prisma
if (url.startsWith("libsql://")) {
  const libsql = createClient({ url, authToken })
  const adapter = new PrismaLibSQL(libsql)
  prisma = new PrismaClient({ adapter })
} else {
  prisma = new PrismaClient()
}

const ADMIN_ID = "cc02062b-37a5-43c2-95ac-9535c233cc57"

const PLATFORMS = [
  {
    platform: "whatsapp",
    enabled: true,
    config: {
      fields: {
        api_key: process.env.WHATSAPP_API_KEY || "",
        api_url: process.env.WHATSAPP_API_URL || "http://localhost:8080",
        group_id: process.env.WHATSAPP_GROUP_ID || "",
      },
      storiesEnabled: true,
    },
  },
  {
    platform: "facebook",
    enabled: true,
    config: {
      fields: {
        access_token: process.env.IG_ACCESS_TOKEN || "",
        page_id: "1189397440913079",
      },
    },
  },
  {
    platform: "instagram",
    enabled: true,
    config: {
      fields: {
        access_token: process.env.IG_ACCESS_TOKEN || "",
        ig_user_id: "17841437457097933",
      },
      customPrompt: "REGRAS OBRIGATÓRIAS para este post do Instagram:\n1. No campo 'cta', coloque EXATAMENTE este texto (sem alterar nada): 'Comenta EU QUERO que envio o link! Link para nosso grupo VIP do WhatsApp e Telegram na bio!'\n2. No campo 'hashtags', gere de 8 a 12 hashtags relevantes ao produto, separadas por espaço, começando com #. Inclua hashtags de promoção (#achadinhos, #ofertadodia, #shopee) e hashtags específicas do produto.",
    },
  },
  { platform: "tiktok", enabled: false, config: { fields: { access_token: "", client_key: "", client_secret: "" } } },
  { platform: "telegram", enabled: false, config: { fields: { bot_token: "", chat_id: "" } } },
  { platform: "pinterest", enabled: false, config: { fields: { access_token: "", board_id: "" } } },
  { platform: "youtube-shorts", enabled: false, config: { fields: { access_token: "", refresh_token: "", client_id: "", client_secret: "" } } },
]

async function ensureUser() {
  const existing = await prisma.user.findUnique({ where: { id: ADMIN_ID } })
  if (existing) return false

  const bcrypt = await import("bcryptjs")
  const { randomBytes } = await import("crypto")
  const adminPassword = process.env.ADMIN_PASSWORD || randomBytes(9).toString("base64url")
  const hash = await bcrypt.default.hash(adminPassword, 12)
  await prisma.user.create({
    data: {
      id: ADMIN_ID,
      username: "admin",
      name: "Administrador",
      email: "admin@example.com",
      passwordHash: hash,
      role: "admin",
      apiKey: process.env.ADMIN_API_KEY || "sp-api-key-" + randomBytes(16).toString("hex"),
      enabled: true,
    },
  })
  console.log("Admin criado: admin /", adminPassword)
  return true
}

async function ensureGeneralConfig() {
  const general = await prisma.systemConfig.findUnique({ where: { key: "general" } })
  let current = {}
  try { if (general) current = JSON.parse(general.value) } catch {}

  const updates = {}
  if (!current.shopeeAppId) updates.shopeeAppId = "18338601001"
  if (!current.shopeeSecret && process.env.SHOPEE_SECRET) updates.shopeeSecret = process.env.SHOPEE_SECRET

  if (Object.keys(updates).length === 0) return false

  const merged = { ...current, ...updates }
  if (general) {
    await prisma.systemConfig.update({ where: { key: "general" }, data: { value: JSON.stringify(merged) } })
  } else {
    await prisma.systemConfig.create({ data: { key: "general", value: JSON.stringify(merged) } })
  }
  return true
}

async function ensureLlmConfig() {
  const existing = await prisma.systemConfig.findUnique({ where: { key: "llm_providers" } })
  if (existing) return false

  const providers = [
    {
      name: "DeepSeek (OpenCode)",
      base_url: "https://opencode.ai/zen/v1",
      api_key: process.env.DEEPSEEK_API_KEY || "",
      primary_model: "deepseek-v4-flash-free",
      fallback_model: "",
      enabled: true,
      is_primary: true,
    },
    {
      name: "Groq (Fallback)",
      base_url: "https://api.groq.com/openai/v1",
      api_key: process.env.GROQ_API_KEY || "",
      primary_model: "meta-llama/llama-4-scout-17b-16e-instruct",
      fallback_model: "",
      enabled: true,
      is_primary: false,
    },
  ]
  await prisma.systemConfig.create({ data: { key: "llm_providers", value: JSON.stringify(providers) } })
  return true
}

async function ensurePlatform(p) {
  const existing = await prisma.userPlatform.findUnique({
    where: { userId_platform: { userId: ADMIN_ID, platform: p.platform } },
  })

  if (existing) {
    let cfg = {}
    try { cfg = JSON.parse(existing.config || "{}") } catch {}
    
    // Always update customPrompt if the seed defines one (to propagate improvements)
    if (p.config.customPrompt && cfg.customPrompt !== p.config.customPrompt) {
      cfg.customPrompt = p.config.customPrompt
      await prisma.userPlatform.update({
        where: { id: existing.id },
        data: { config: JSON.stringify(cfg) }
      })
      console.log(`  [updated customPrompt] ${p.platform}`)
    }

    const fields = cfg.fields || {}
    const hasData = Object.values(fields).some(v => typeof v === "string" && v.length > 0)
    if (existing.enabled || hasData) {
      console.log(`  [skip] ${p.platform} (already configured)`)
      return false
    }
  }

  await prisma.userPlatform.upsert({
    where: { userId_platform: { userId: ADMIN_ID, platform: p.platform } },
    update: { enabled: p.enabled, config: JSON.stringify(p.config) },
    create: { userId: ADMIN_ID, platform: p.platform, enabled: p.enabled, config: JSON.stringify(p.config) },
  })
  console.log(`  [seeded] ${p.platform}`)
  return true
}

async function main() {
  console.log("=== Idempotent seed ===")
  const userCreated = await ensureUser()
  console.log(`User: ${userCreated ? "created" : "exists"}`)

  const generalUpdated = await ensureGeneralConfig()
  console.log(`Shopee config: ${generalUpdated ? "updated" : "exists"}`)

  const llmCreated = await ensureLlmConfig()
  console.log(`LLM config: ${llmCreated ? "created" : "exists"}`)

  for (const p of PLATFORMS) {
    await ensurePlatform(p)
  }

  console.log("=== Seed complete ===")
}

main()
  .catch(e => {
    console.error("Seed error:", e.message)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
