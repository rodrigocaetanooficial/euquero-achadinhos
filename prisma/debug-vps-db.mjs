import { PrismaClient } from "@prisma/client"
import fs from "fs"
import path from "path"

// Force use of local SQLite database on the VPS
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: "file:/opt/shopee-publisher-v3/prisma/prod.db"
    }
  }
})

async function main() {
  try {
    const executions = await prisma.execution.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        results: true
      }
    })

    const errors = await prisma.error.findMany({
      orderBy: { timestamp: "desc" },
      take: 30
    })

    const igPlatform = await prisma.userPlatform.findFirst({
      where: { platform: "instagram" }
    })

    const promptConfig = await prisma.systemConfig.findUnique({ where: { key: "llm_prompt" } })

    const debugData = {
      timestamp: new Date().toISOString(),
      executions,
      errors,
      instagramConfig: igPlatform ? JSON.parse(igPlatform.config || "{}") : null,
      promptConfig: promptConfig ? JSON.parse(promptConfig.value) : null
    }

    const publicDir = path.resolve(process.cwd(), "public")
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true })
    }

    // Write to the build output directory and the deployment target directory
    fs.writeFileSync(
      path.join(publicDir, "debug-data.json"),
      JSON.stringify(debugData, null, 2)
    )
    
    // Also write directly to the active web app public folder if it exists
    const vpsPublicDir = "/opt/shopee-publisher-v3/public"
    if (fs.existsSync(vpsPublicDir)) {
      fs.writeFileSync(
        path.join(vpsPublicDir, "debug-data.json"),
        JSON.stringify(debugData, null, 2)
      )
    }

    console.log("=== Debug data successfully written to public/debug-data.json ===")
  } catch (e) {
    console.error("Error reading database:", e)
  } finally {
    await prisma.$disconnect()
  }
}

main()
