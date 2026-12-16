import { PrismaClient } from "@prisma/client"
import { PrismaLibSQL } from "@prisma/adapter-libsql"
import { createClient } from "@libsql/client"
import bcrypt from "bcryptjs"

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

async function main() {
  const existing = await prisma.user.findUnique({ where: { username: "admin" } })
  if (existing) {
    console.log("Admin user already exists, skipping seed.")
    return
  }

  const { randomBytes } = await import("crypto")
  const adminPassword = process.env.ADMIN_PASSWORD || randomBytes(9).toString("base64url")
  const hash = await bcrypt.hash(adminPassword, 12)
  await prisma.user.create({
    data: {
      id: "cc02062b-37a5-43c2-95ac-9535c233cc57",
      username: "admin",
      name: "Administrador",
      email: "admin@example.com",
      passwordHash: hash,
      role: "admin",
      apiKey: process.env.ADMIN_API_KEY || "sp-api-key-" + randomBytes(16).toString("hex"),
      enabled: true,
    },
  })
  console.log("Admin user created: admin /", adminPassword)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
