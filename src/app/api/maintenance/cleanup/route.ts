import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

export async function GET(request: Request) {
  // Sessão do painel ou API key do usuário. O antigo ?token= era o próprio
  // AUTH_SECRET fatiado e ainda aceitava o literal "dev-bypass-cron" em produção.
  const authed = await authenticate(request)
  if (authed instanceof NextResponse) return authed

  try {
    const now = new Date()
    
    // Calculate dates
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    // 1. Delete Executions older than 30 days
    // This will cascade delete ExecutionResult
    // However, the `Error` table has `onDelete: SetNull` for executionId.
    const deletedExecutions = await prisma.execution.deleteMany({
      where: {
        createdAt: {
          lt: thirtyDaysAgo
        }
      }
    })

    // 2. Delete Errors older than 30 days (or those orphaned if their execution was deleted)
    const deletedErrors = await prisma.error.deleteMany({
      where: {
        timestamp: {
          lt: thirtyDaysAgo
        }
      }
    })

    // 3. Delete Links older than 30 days (link history window)
    // This will cascade delete LinkClick
    const deletedLinks = await prisma.link.deleteMany({
      where: {
        createdAt: {
          lt: thirtyDaysAgo
        }
      }
    })

    return NextResponse.json({
      success: true,
      message: "Cleanup completed successfully",
      deleted: {
        executions: deletedExecutions.count,
        errors: deletedErrors.count,
        links: deletedLinks.count
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error("[maintenance/cleanup] Error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}
