import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: Request) {
  const url = new URL(request.url)
  const token = url.searchParams.get("token")

  // Simple security check for the cron endpoint
  if (token !== process.env.CRON_SECRET && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)

    // 1. Delete Executions older than 30 days
    // Cascade delete on ExecutionResult will handle children.
    const execResult = await prisma.execution.deleteMany({
      where: {
        createdAt: {
          lt: thirtyDaysAgo,
        },
      },
    })

    // 2. Delete MediaAssets older than 30 days
    const mediaResult = await prisma.mediaAsset.deleteMany({
      where: {
        createdAt: {
          lt: thirtyDaysAgo,
        },
      },
    })

    // 3. Delete Links older than 30 days (link history window)
    // Cascade delete will delete associated LinkClick records.
    const linkResult = await prisma.link.deleteMany({
      where: {
        createdAt: {
          lt: thirtyDaysAgo
        }
      }
    })

    // 4. Cleanup temporary video files older than 1 day
    let deletedTempFiles = 0
    try {
      const fs = await import("fs")
      const path = await import("path")
      const os = await import("os")
      const { getTempServeDir } = await import("@/lib/temp-utils")
      const TEMP_SERVE_DIR = getTempServeDir()
      if (fs.existsSync(TEMP_SERVE_DIR)) {
        const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000
        const files = fs.readdirSync(TEMP_SERVE_DIR)
        for (const file of files) {
          const filePath = path.join(TEMP_SERVE_DIR, file)
          const stats = fs.statSync(filePath)
          if (stats.mtimeMs < oneDayAgo) {
            fs.unlinkSync(filePath)
            deletedTempFiles++
          }
        }
      }
    } catch (e) {
      console.error("[cron/cleanup] Error cleaning temp files:", e)
    }

    return NextResponse.json({
      message: "Cleanup completed",
      deletedExecutions: execResult.count,
      deletedMediaAssets: mediaResult.count,
      deletedLinks: linkResult.count,
      deletedTempFiles
    })
  } catch (error) {
    console.error("[cron/cleanup] Error:", error)
    return NextResponse.json(
      { error: "Internal server error during cleanup" },
      { status: 500 }
    )
  }
}
