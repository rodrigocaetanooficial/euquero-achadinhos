import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { z } from "zod"

const saveSchema = z.object({
  platform: z.string().min(1),
  enabled: z.boolean(),
  config: z.record(z.string(), z.unknown()).optional(),
})

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 })
  }

  let user
  try {
    user = await authenticate(request)
  } catch {
    return NextResponse.json({ error: "Erro de autenticação" }, { status: 500 })
  }
  if (user instanceof NextResponse) return user

  const parsed = saveSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos", issues: parsed.error.issues }, { status: 400 })
  }

  const { platform, enabled } = parsed.data
  const config = parsed.data.config || {}

  // Automatically exchange User Access Tokens for long-lived Page Access Tokens
  if (config && (platform === "facebook" || platform === "instagram")) {
    await processMetaToken(platform, config)
  }

  try {
    await prisma.userPlatform.upsert({
      where: { userId_platform: { userId: user.id, platform } },
      update: {
        enabled,
        config: JSON.stringify(config),
      },
      create: {
        userId: user.id,
        platform,
        enabled,
        config: JSON.stringify(config),
      },
    })
    return NextResponse.json({ success: true, platform })
  } catch (e) {
    const msg = (e as Error).message
    console.error("[platforms save]", msg)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

async function processMetaToken(platform: string, config: Record<string, any>) {
  const token = config?.fields?.access_token || config?.access_token
  if (!token || typeof token !== "string" || !token.startsWith("EAA")) return

  console.log(`[platforms save] processing Meta token for ${platform}...`)

  const appId = process.env.META_APP_ID || ""
  const appSecret = process.env.META_APP_SECRET || ""
  if (!appId || !appSecret) {
    console.warn("[platforms save] META_APP_ID/META_APP_SECRET ausentes — token não será trocado por Page token")
    return
  }
  const graphUrl = "https://graph.facebook.com/v22.0"

  try {
    // 1. Exchange short-lived token for long-lived token (if it's a user token)
    const debugRes = await fetch(`${graphUrl}/debug_token?input_token=${token}&access_token=${appId}|${appSecret}`)
    const debugJson = await debugRes.json() as any
    const tokenType = debugJson?.data?.type // "USER" or "PAGE"

    let longLivedUserToken = token
    if (tokenType === "USER") {
      console.log(`[platforms save] token is USER token, exchanging for long-lived user token...`)
      const llRes = await fetch(`${graphUrl}/oauth/access_token?grant_type=fb_exchange_token&client_id=${appId}&client_secret=${appSecret}&fb_exchange_token=${token}`)
      const llData = await llRes.json() as any
      if (llData.access_token) {
        longLivedUserToken = llData.access_token
      }
    }

    // 2. Fetch pages to get the Page Access Token
    console.log(`[platforms save] fetching connected pages...`)
    const pagesRes = await fetch(`${graphUrl}/me/accounts?access_token=${longLivedUserToken}`)
    const pagesJson = await pagesRes.json() as any
    const pages = pagesJson?.data || []

    if (pages.length === 0) {
      console.warn(`[platforms save] no pages found for user token`)
      return
    }

    let targetPageToken = ""

    if (platform === "facebook") {
      const pageId = config?.fields?.page_id || config?.page_id
      if (pageId) {
        const matchedPage = pages.find((p: any) => String(p.id) === String(pageId))
        if (matchedPage) {
          targetPageToken = matchedPage.access_token
          console.log(`[platforms save] found matched Facebook page: ${matchedPage.name}`)
        }
      }
      if (!targetPageToken && pages.length > 0) {
        targetPageToken = pages[0].access_token
        console.log(`[platforms save] fallback to first page: ${pages[0].name}`)
      }
    } else if (platform === "instagram") {
      const igUserId = config?.fields?.ig_user_id || config?.ig_user_id
      if (igUserId) {
        for (const page of pages) {
          const pageToken = page.access_token
          const pageId = page.id
          try {
            const igRes = await fetch(`${graphUrl}/${pageId}?fields=instagram_business_account&access_token=${pageToken}`)
            const igJson = await igRes.json() as any
            const connectedIgId = igJson?.instagram_business_account?.id
            if (connectedIgId && String(connectedIgId) === String(igUserId)) {
              targetPageToken = pageToken
              console.log(`[platforms save] found connected Instagram page: ${page.name} for IG: ${igUserId}`)
              break
            }
          } catch (e) {
            console.error(`[platforms save] error checking page ${page.name}:`, e)
          }
        }
      }
      if (!targetPageToken && pages.length > 0) {
        targetPageToken = pages[0].access_token
        console.log(`[platforms save] fallback to first page token for Instagram`)
      }
    }

    if (targetPageToken) {
      if (config.fields) {
        config.fields.access_token = targetPageToken
      } else {
        config.access_token = targetPageToken
      }
      console.log(`[platforms save] successfully swapped access token with Page Access Token!`)
    }
  } catch (err) {
    console.error(`[platforms save] failed to process/exchange token:`, err)
  }
}
