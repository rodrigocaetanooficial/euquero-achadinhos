import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const executionId = searchParams.get("executionId")

  if (!executionId) {
    return NextResponse.json({ error: "executionId required" }, { status: 400 })
  }

  try {
    const execution = await prisma.execution.findUnique({
      where: { id: executionId },
      select: {
        id: true,
        status: true,
        productName: true,
        totalPlatforms: true,
        successfulPlatforms: true,
        results: {
          select: { platform: true, status: true, errorMessage: true, publishedUrl: true },
        },
      },
    })

    if (!execution) {
      return NextResponse.json({ error: "Execution not found" }, { status: 404 })
    }

    return NextResponse.json(execution)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
