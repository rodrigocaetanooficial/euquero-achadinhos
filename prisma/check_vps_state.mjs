import { createClient } from "@libsql/client"

const db = createClient({
  url: process.env.DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
})

console.log("=== MEDIA ASSETS (no Turso) ===")
const assets = await db.execute("SELECT id, name, type, storageKey FROM MediaAsset")
console.log(JSON.stringify(assets.rows, null, 2))

console.log("\n=== USER PLATFORMS (configs) ===")
const platforms = await db.execute("SELECT platform, enabled, config FROM UserPlatform WHERE enabled = 1")
for (const row of platforms.rows) {
  const cfg = JSON.parse(row.config || "{}")
  console.log(`\nPlatform: ${row.platform}`)
  console.log(`  overlayId: ${cfg.overlayId || "(não configurado)"}`)
  console.log(`  musicId: ${cfg.musicId || "(não configurado)"}`)
  console.log(`  musicMode: ${cfg.musicMode || "(não configurado)"}`)
  console.log(`  convertVideo: ${cfg.convertVideo ?? "(não configurado)"}`)
}
