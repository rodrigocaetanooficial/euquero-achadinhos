import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { activeTikTokToken } from "@/lib/tiktok-token"

// GET /api/tiktok/creator-info
// Dados do criador exigidos pelas diretrizes de compartilhamento da TikTok: a tela de
// confirmação precisa MOSTRAR isto (apelido, avatar, níveis de privacidade permitidos e
// o que o criador desativou) antes de o criador autorizar a publicação.
export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const row = await prisma.userPlatform.findUnique({
    where: { userId_platform: { userId: user.id, platform: "tiktok" } },
  })

  let fields: Record<string, string> = {}
  try {
    fields = (JSON.parse(row?.config || "{}").fields || {}) as Record<string, string>
  } catch {}

  if (!row?.enabled || !fields.access_token) {
    return NextResponse.json({ connected: false, reason: "TikTok não conectado" }, { status: 409 })
  }

  const token = await activeTikTokToken(fields)

  let res: Response
  try {
    res = await fetch("https://open.tiktokapis.com/v2/post/publish/creator_info/query/", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=UTF-8" },
      body: "",
      signal: AbortSignal.timeout(20000),
    })
  } catch (e) {
    return NextResponse.json({ connected: true, error: `TikTok inacessível: ${(e as Error).message}` }, { status: 502 })
  }

  const payload = await res.json().catch(() => ({}))
  const err = payload?.error
  if (!res.ok || (err && err.code && err.code !== "ok")) {
    return NextResponse.json(
      { connected: true, error: err?.message || `HTTP ${res.status}` },
      { status: 502 },
    )
  }

  const d = payload.data || {}
  return NextResponse.json({
    connected: true,
    username: d.creator_username || "",
    nickname: d.creator_nickname || "",
    avatar: d.creator_avatar_url || "",
    privacyLevelOptions: d.privacy_level_options || ["SELF_ONLY"],
    commentDisabled: !!d.comment_disabled,
    duetDisabled: !!d.duet_disabled,
    stitchDisabled: !!d.stitch_disabled,
    maxVideoDurationSec: d.max_video_post_duration_sec || 0,
  })
}
