import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
  }

  const userId = session.user.id

  // Fetch TikTok platform configuration for this user
  const userPlatform = await prisma.userPlatform.findUnique({
    where: {
      userId_platform: {
        userId,
        platform: "tiktok",
      },
    },
  })

  if (!userPlatform) {
    return new NextResponse("Configuração do TikTok não encontrada. Por favor, preencha o Client Key e salve no painel.", { status: 400 })
  }

  let config: any = {}
  try {
    config = JSON.parse(userPlatform.config || "{}")
  } catch (e) {
    return new NextResponse("Configuração inválida. Salve os parâmetros novamente.", { status: 400 })
  }

  const fields = config.fields || {}
  const clientKey = fields.client_key || ""

  if (!clientKey) {
    return new NextResponse("Client Key do TikTok não configurada. Preencha no painel e salve antes de conectar.", { status: 400 })
  }

  let baseUrl = process.env.AUTH_URL || "http://localhost:3000"
  // Strip trailing slash if present
  if (baseUrl.endsWith("/")) {
    baseUrl = baseUrl.slice(0, -1)
  }
  const redirectUri = `${baseUrl}/api/auth/tiktok/callback`

  // TikTok authorize URL
  const state = userId // Use the userId to find the correct record in the callback
  const scope = "user.info.basic,video.upload,video.publish"
  const authUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&scope=${encodeURIComponent(scope)}&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`

  return NextResponse.redirect(authUrl)
}
