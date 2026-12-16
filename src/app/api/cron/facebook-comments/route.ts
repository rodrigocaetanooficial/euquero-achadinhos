import { NextResponse } from "next/server"
import { checkFacebookComments } from "@/lib/fb-comment"

// Cron da VPS: varre comentários novos no Facebook e responde ("quero" → DM).
export async function GET(request: Request) {
  const url = new URL(request.url)
  const token = url.searchParams.get("token")

  if (token !== process.env.CRON_SECRET && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const result = await checkFacebookComments()
    return NextResponse.json({ message: "Facebook comments checked", ...result })
  } catch (error) {
    console.error("[cron/facebook-comments] Error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
