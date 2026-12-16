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

async function tableExists(name) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT name FROM sqlite_master WHERE type='table' AND name=?`, name,
  )
  return rows.length > 0
}

async function columnExists(table, column) {
  const rows = await prisma.$queryRawUnsafe(
    `PRAGMA table_info("${table}")`,
  )
  return rows.some(r => r.name === column)
}

async function indexExists(name) {
  const rows = await prisma.$queryRawUnsafe(
    `SELECT name FROM sqlite_master WHERE type='index' AND name=?`, name,
  )
  return rows.length > 0
}

async function createTable(name, ddl) {
  if (await tableExists(name)) {
    console.log(`  [exists] ${name}`)
    return
  }
  await prisma.$executeRawUnsafe(`CREATE TABLE ${ddl}`)
  console.log(`  [created] ${name}`)
}

async function addColumn(table, column, ddl) {
  if (!(await tableExists(table))) {
    console.log(`  [skip col] ${table}.${column} (table missing)`)
    return
  }
  if (await columnExists(table, column)) {
    console.log(`  [exists] ${table}.${column}`)
    return
  }
  await prisma.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN ${ddl}`)
  console.log(`  [added] ${table}.${column}`)
}

async function createIndex(name, ddl) {
  if (await indexExists(name)) return
  try {
    await prisma.$executeRawUnsafe(ddl)
    console.log(`  [index] ${name}`)
  } catch (e) {
    /* ignore duplicate */
  }
}

async function main() {
  console.log("=== Schema sync start ===")

  await createTable("User", `"User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "avatar" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'user',
    "apiKey" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)

  await createTable("Account", `"Account" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refreshToken" TEXT,
    "accessToken" TEXT,
    "expiresAt" INTEGER,
    "tokenType" TEXT,
    "scope" TEXT,
    "idToken" TEXT,
    "sessionState" TEXT,
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`)

  await createTable("Session", `"Session" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" DATETIME NOT NULL,
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`)

  await createTable("UserPlatform", `"UserPlatform" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT 1,
    "config" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`)

  await createTable("Execution", `"Execution" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "productName" TEXT,
    "productImage" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "source" TEXT NOT NULL DEFAULT 'manual',
    "totalPlatforms" INTEGER NOT NULL DEFAULT 0,
    "successfulPlatforms" INTEGER NOT NULL DEFAULT 0,
    "convertVideo" BOOLEAN NOT NULL DEFAULT 0,
    "videoAudio" TEXT,
    "linkId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`)

  await createTable("ExecutionResult", `"ExecutionResult" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "executionId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "errorMessage" TEXT,
    "publishedUrl" TEXT,
    "duration" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("executionId") REFERENCES "Execution"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`)

  await createTable("Link", `"Link" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "productUrl" TEXT NOT NULL,
    "productName" TEXT,
    "shortCode" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`)

  await createTable("LinkClick", `"LinkClick" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "linkId" TEXT NOT NULL,
    "platform" TEXT,
    "country" TEXT,
    "referrer" TEXT,
    "ipHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("linkId") REFERENCES "Link"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`)

  await createTable("Error", `"Error" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "executionId" TEXT,
    "level" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "details" TEXT,
    "source" TEXT,
    "count" INTEGER NOT NULL DEFAULT 1,
    "timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("executionId") REFERENCES "Execution"("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`)

  await createTable("MediaAsset", `"MediaAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "mimeType" TEXT,
    "dimensions" TEXT,
    "duration" TEXT,
    "storageKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)

  await createTable("SystemConfig", `"SystemConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL
  )`)

  await createTable("ScheduledPost", `"ScheduledPost" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "productUrl" TEXT NOT NULL,
    "productName" TEXT,
    "productImage" TEXT,
    "platforms" TEXT NOT NULL,
    "scheduledFor" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "executionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`)

  await createTable("InstagramComment", `"InstagramComment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "commentId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "senderIgId" TEXT NOT NULL,
    "senderUsername" TEXT,
    "text" TEXT NOT NULL,
    "shortUrl" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`)


  console.log("=== Adding missing columns ===")

  await addColumn("Execution", "convertVideo", '"convertVideo" BOOLEAN NOT NULL DEFAULT 0')
  await addColumn("Execution", "videoAudio", '"videoAudio" TEXT')
  await addColumn("Execution", "linkId", '"linkId" TEXT')
  await addColumn("Execution", "finishedAt", '"finishedAt" DATETIME')
  await addColumn("ExecutionResult", "duration", '"duration" INTEGER')
  await addColumn("Error", "executionId", '"executionId" TEXT')
  await addColumn("Error", "details", '"details" TEXT')
  await addColumn("Error", "source", '"source" TEXT')
  await addColumn("Error", "count", '"count" INTEGER NOT NULL DEFAULT 1')
  await addColumn("Error", "timestamp", '"timestamp" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP')
  await addColumn("MediaAsset", "dimensions", '"dimensions" TEXT')
  await addColumn("MediaAsset", "duration", '"duration" TEXT')
  await addColumn("MediaAsset", "mimeType", '"mimeType" TEXT')
  await addColumn("Link", "productName", '"productName" TEXT')

  console.log("=== Indexes ===")
  await createIndex("UserPlatform_userId_platform_key", `CREATE UNIQUE INDEX "UserPlatform_userId_platform_key" ON "UserPlatform"("userId", "platform")`)
  await createIndex("Account_provider_providerAccountId_key", `CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId")`)
  await createIndex("Session_sessionToken_key", `CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken")`)
  await createIndex("User_username_key", `CREATE UNIQUE INDEX "User_username_key" ON "User"("username")`)
  await createIndex("User_apiKey_key", `CREATE UNIQUE INDEX "User_apiKey_key" ON "User"("apiKey")`)
  await createIndex("Link_shortCode_key", `CREATE UNIQUE INDEX "Link_shortCode_key" ON "Link"("shortCode")`)
  await createIndex("Error_level_idx", `CREATE INDEX "Error_level_idx" ON "Error"("level")`)
  await createIndex("Error_timestamp_idx", `CREATE INDEX "Error_timestamp_idx" ON "Error"("timestamp")`)
  await createIndex("LinkClick_linkId_idx", `CREATE INDEX "LinkClick_linkId_idx" ON "LinkClick"("linkId")`)
  await createIndex("LinkClick_createdAt_idx", `CREATE INDEX "LinkClick_createdAt_idx" ON "LinkClick"("createdAt")`)
  await createIndex("SystemConfig_key_key", `CREATE UNIQUE INDEX "SystemConfig_key_key" ON "SystemConfig"("key")`)
  await createIndex("MediaAsset_userId_type_idx", `CREATE INDEX "MediaAsset_userId_type_idx" ON "MediaAsset"("userId", "type")`)
  await createIndex("ExecutionResult_platform_publishedUrl_idx", `CREATE INDEX "ExecutionResult_platform_publishedUrl_idx" ON "ExecutionResult"("platform", "publishedUrl")`)
  await createIndex("ScheduledPost_userId_idx", `CREATE INDEX "ScheduledPost_userId_idx" ON "ScheduledPost"("userId")`)
  await createIndex("ScheduledPost_scheduledFor_idx", `CREATE INDEX "ScheduledPost_scheduledFor_idx" ON "ScheduledPost"("scheduledFor")`)
  await createIndex("ScheduledPost_status_idx", `CREATE INDEX "ScheduledPost_status_idx" ON "ScheduledPost"("status")`)

  // InstagramComment (captured via webhook, lookup por comentarista + por post)
  await createIndex("InstagramComment_commentId_key", `CREATE UNIQUE INDEX "InstagramComment_commentId_key" ON "InstagramComment"("commentId")`)
  await createIndex("InstagramComment_senderIgId_createdAt_idx", `CREATE INDEX "InstagramComment_senderIgId_createdAt_idx" ON "InstagramComment"("senderIgId", "createdAt")`)
  await createIndex("InstagramComment_mediaId_idx", `CREATE INDEX "InstagramComment_mediaId_idx" ON "InstagramComment"("mediaId")`)



  console.log("=== Schema sync complete ===")
}

main()
  .then(async () => {
    const tables = await prisma.$queryRawUnsafe(
      `SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`,
    )
    console.log(`Tables in DB: ${tables.map(t => t.name).join(", ")}`)
  })
  .catch(e => {
    console.error("FATAL:", e.message)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
