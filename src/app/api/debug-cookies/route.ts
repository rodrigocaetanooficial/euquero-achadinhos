import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"

export async function GET(request: Request) {
  const cookieHeader = request.headers.get("cookie") || "(none)"
  const cookies = Object.fromEntries(
    (cookieHeader === "(none)" ? [] : cookieHeader.split("; ").map(c => {
      const [k, ...v] = c.split("=")
      return [k, v.join("=")]
    }))
  )

  const session = await auth()

  return NextResponse.json({
    cookieHeader: cookieHeader.substring(0, 500),
    cookieNames: Object.keys(cookies),
    hasSessionToken: "authjs.session-token" in cookies,
    hasSecureSessionToken: "__Secure-authjs.session-token" in cookies,
    session: session ? {
      user: session.user,
      expires: session.expires,
    } : null,
    basePath: process.env.NEXT_PUBLIC_BASE_PATH,
    authUrl: process.env.AUTH_URL,
  })
}
