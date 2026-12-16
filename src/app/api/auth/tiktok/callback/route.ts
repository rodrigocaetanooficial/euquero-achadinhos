import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get("code")
  const state = searchParams.get("state") // state is the userId

  let baseUrl = process.env.AUTH_URL || "http://localhost:3000"
  if (baseUrl.endsWith("/")) {
    baseUrl = baseUrl.slice(0, -1)
  }

  if (!code || !state) {
    return NextResponse.redirect(`${baseUrl}/settings/platforms?error=tiktok_missing_params`)
  }

  try {
    // 1. Fetch UserPlatform config for TikTok
    const userPlatform = await prisma.userPlatform.findUnique({
      where: {
        userId_platform: {
          userId: state,
          platform: "tiktok",
        },
      },
    })

    if (!userPlatform) {
      return NextResponse.redirect(`${baseUrl}/settings/platforms?error=tiktok_not_found`)
    }

    let config: any = {}
    try {
      config = JSON.parse(userPlatform.config || "{}")
    } catch {}

    const fields = config.fields || {}
    const clientKey = fields.client_key || ""
    const clientSecret = fields.client_secret || ""

    if (!clientKey || !clientSecret) {
      return NextResponse.redirect(`${baseUrl}/settings/platforms?error=tiktok_missing_credentials`)
    }

    const redirectUri = `${baseUrl}/api/auth/tiktok/callback`

    // 2. Exchange code for access token
    const tokenUrl = "https://open.tiktokapis.com/v2/oauth/token/"
    
    // Body needs to be x-www-form-urlencoded
    const params = new URLSearchParams()
    params.append("client_key", clientKey)
    params.append("client_secret", clientSecret)
    params.append("code", code)
    params.append("grant_type", "authorization_code")
    params.append("redirect_uri", redirectUri)

    const tokenRes = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Cache-Control": "no-cache",
      },
      body: params.toString(),
    })

    if (!tokenRes.ok) {
      const errText = await tokenRes.text()
      console.error("[TikTok token exchange failed]", errText)
      return NextResponse.redirect(`${baseUrl}/settings/platforms?error=tiktok_token_failed`)
    }

    const tokenData = await tokenRes.json()
    const { access_token, open_id, refresh_token } = tokenData

    if (!access_token || !open_id) {
      console.error("[TikTok response missing tokens]", tokenData)
      return NextResponse.redirect(`${baseUrl}/settings/platforms?error=tiktok_invalid_response`)
    }

    // 3. Update the database config fields
    if (!config.fields) {
      config.fields = {}
    }
    config.fields.access_token = access_token
    config.fields.open_id = open_id
    if (refresh_token) {
      config.fields.refresh_token = refresh_token
    }

    await prisma.userPlatform.update({
      where: { id: userPlatform.id },
      data: {
        config: JSON.stringify(config),
        enabled: true,
      },
    })

    return NextResponse.redirect(`${baseUrl}/settings/platforms?success=tiktok`)
  } catch (error) {
    console.error("[TikTok Callback Exception]", error)
    return NextResponse.redirect(`${baseUrl}/settings/platforms?error=tiktok_exception`)
  }
}
