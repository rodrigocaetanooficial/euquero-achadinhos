import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { createHash } from "crypto"
import { clickSkipReason } from "@/lib/click-filter"

const SUPPORTED_SOURCES = new Set([
  "whatsapp",
  "facebook",
  "instagram",
  "telegram",
  "tiktok",
  "pinterest",
  "youtube-shorts",
  "direct",
])

function detectFromReferrer(referrer: string | null): string | null {
  if (!referrer) return null
  const r = referrer.toLowerCase()
  if (r.includes("whatsapp")) return "whatsapp"
  if (r.includes("facebook") || r.includes("fb.com") || r.includes("fb.me")) return "facebook"
  if (r.includes("instagram")) return "instagram"
  if (r.includes("t.me") || r.includes("telegram")) return "telegram"
  if (r.includes("tiktok")) return "tiktok"
  if (r.includes("pinterest") || r.includes("pin.it")) return "pinterest"
  if (r.includes("youtube") || r.includes("youtu.be")) return "youtube-shorts"
  if (r.includes("twitter") || r.includes("t.co") || r.includes("x.com")) return "direct"
  return null
}

function detectFromUserAgent(userAgent: string | null): string | null {
  if (!userAgent) return null
  const ua = userAgent.toLowerCase()
  if (ua.includes("whatsapp")) return "whatsapp"
  if (ua.includes("fbav") || ua.includes("fban") || ua.includes("facebook")) return "facebook"
  if (ua.includes("instagram")) return "instagram"
  if (ua.includes("telegram")) return "telegram"
  if (ua.includes("tiktok") || ua.includes("bytedancewebview") || ua.includes("musical_ly")) return "tiktok"
  if (ua.includes("pinterest")) return "pinterest"
  if (ua.includes("youtube")) return "youtube-shorts"
  return null
}

function hashIp(ip: string | null): string | null {
  if (!ip) return null
  return createHash("sha256").update(ip).digest("hex").slice(0, 16)
}

function isBot(userAgent: string | null): boolean {
  if (!userAgent) return false
  const ua = userAgent.toLowerCase()
  
  const botKeywords = [
    "googlebot",
    "bingbot",
    "yandexbot",
    "ahrefsbot",
    "semrushbot",
    "baiduspider",
    "facebookexternalhit",
    "facebot",
    "twitterbot",
    "telegrambot",
    "pinterestbot",
    "tumblr",
    "discordbot",
    "slackbot",
    "bot",
    "crawler",
    "spider",
    "curl",
    "wget",
    "python-requests",
    "node-fetch",
    "axios",
    "headless",
  ]
  
  if (ua.includes("bytespider") || ua.includes("tiktokbot") || ua.includes("whatsapp/")) {
    return true
  }

  return botKeywords.some(keyword => ua.includes(keyword))
}

// GET /api/links/:code — redirect and track click
export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params
  const url = new URL(request.url)
  const explicitSrc = url.searchParams.get("src")?.toLowerCase().trim() || ""

  const link = await prisma.link.findUnique({ where: { shortCode: code } })
  if (!link) {
    return NextResponse.json({ error: "Link não encontrado" }, { status: 404 })
  }

  const referrer = request.headers.get("referer")
  const userAgent = request.headers.get("user-agent")
  const platform =
    detectFromReferrer(referrer)
    ?? (SUPPORTED_SOURCES.has(explicitSrc) ? explicitSrc : null)
    ?? detectFromUserAgent(userAgent)
    ?? "direct"

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? request.headers.get("x-real-ip")
    ?? null
  const ipHash = hashIp(ip)

  // The shortlink is created BEFORE publishing (its URL is in the caption), so
  // "when did this go live" comes from the first successful result, not the link.
  const firstPublish = await prisma.executionResult.findFirst({
    where: { execution: { linkId: link.id }, status: "success" },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  })

  // One count per person per link: a repeat from the same IP is a reload/tap,
  // not another click. Reads before the insert, so two simultaneous hits can
  // still both land — good enough, and cheaper than a lock.
  const alreadyCountedSameIp = ipHash
    ? (await prisma.linkClick.count({
        where: { linkId: link.id, ipHash },
      })) > 0
    : false

  const skip = clickSkipReason({
    isBot: isBot(userAgent),
    ipHash,
    alreadyCountedSameIp,
    publishedAtMs: firstPublish ? firstPublish.createdAt.getTime() : null,
    nowMs: Date.now(),
  })

  if (skip) {
    console.log(`[shortlink] skipped click (${skip}) for code=${code}`)
  } else {
    prisma.linkClick.create({
      data: {
        linkId: link.id,
        platform,
        referrer: referrer ?? undefined,
        ipHash: ipHash ?? undefined,
      },
    }).catch(() => { /* ignore tracking errors */ })
  }

  return NextResponse.redirect(link.productUrl, { status: 302 })
}

