import { NextRequest, NextResponse } from "next/server"
import crypto from "crypto"

const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3003").replace(/\/$/, "")

function base64UrlDecode(str: string): string {
  str = str.replace(/-/g, "+").replace(/_/g, "/")
  while (str.length % 4) str += "="
  return Buffer.from(str, "base64").toString("utf-8")
}

function parseSignedRequest(signedRequest: string, appSecret: string): any | null {
  try {
    const [encodedSig, payload] = signedRequest.split(".", 2)
    if (!encodedSig || !payload) return null

    const sig = base64UrlDecode(encodedSig)
    const expectedSig = crypto.createHmac("sha256", appSecret).update(payload).digest("base64url")

    if (sig !== expectedSig) return null
    return JSON.parse(base64UrlDecode(payload))
  } catch {
    return null
  }
}

export async function POST(request: NextRequest) {
  const appSecret = process.env.FACEBOOK_APP_SECRET

  try {
    if (!appSecret) {
      return NextResponse.json({ error: "FACEBOOK_APP_SECRET not configured" }, { status: 500 })
    }

    const formData = await request.formData()
    const signedRequest = formData.get("signed_request") as string

    if (!signedRequest) {
      return NextResponse.json({ error: "Missing signed_request" }, { status: 400 })
    }

    const data = parseSignedRequest(signedRequest, appSecret)
    if (!data) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 403 })
    }

    const userId = data.user_id
    console.log(`[data-deletion] Received deletion request for Facebook user ${userId}`)

    // Build confirmation response
    const confirmationCode = `${userId}_${Date.now()}`
    const statusUrl = `${siteUrl}/data-deletion?id=${encodeURIComponent(confirmationCode)}`

    return NextResponse.json({
      url: statusUrl,
      confirmation_code: confirmationCode,
    })
  } catch (e) {
    console.error(`[data-deletion] Error:`, (e as Error).message)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}
