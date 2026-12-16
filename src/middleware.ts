import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"

const PUBLIC_PAGES = ["/", "/privacy", "/terms", "/data-deletion"]

const SYSTEM_ROUTES = new Set([
  "login",
  "logout",
  "legacy",
  "links",
  "media",
  "users",
  "profile",
  "publish",
  "settings",
  "analytics",
  "executions",
  "scheduler",
])

export default async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Bypass static files, images, and API routes
  const isStatic = pathname.startsWith("/_next") ||
                   pathname === "/favicon.ico" ||
                   pathname === "/robots.txt" ||
                   pathname === "/sitemap.xml" ||
                   pathname.endsWith(".png") ||
                   pathname.endsWith(".jpg") ||
                   pathname.endsWith(".jpeg") ||
                   pathname.endsWith(".webp") ||
                   pathname.endsWith(".svg") ||
                   pathname.endsWith(".ico") ||
                   pathname.endsWith(".txt") ||
                   pathname.endsWith(".xml")
  const isApi = pathname.startsWith("/api")
  const isPublicPage = PUBLIC_PAGES.includes(pathname)

  if (isStatic || isApi || isPublicPage) {
    return NextResponse.next()
  }

  // Handle shortlink redirects internally (rewrite to API route)
  const pathParts = pathname.split("/").filter(Boolean)
  const isShortCode = pathParts.length === 1 &&
                      /^[a-zA-Z0-9]{6}$/.test(pathParts[0]) &&
                      !SYSTEM_ROUTES.has(pathParts[0].toLowerCase())

  if (isShortCode) {
    return NextResponse.rewrite(new URL(`/api/links/${pathParts[0]}`, request.url))
  }

  // Verify session using next-auth/jwt getToken (verifies signature and expiration)
  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
    cookieName: "authjs.session-token",
  })

  const isAuth = !!token
  const isAuthPage = pathname === "/login" || pathname.endsWith("/login")

  const origin = request.nextUrl.origin

  if (!isAuth && !isAuthPage) {
    return NextResponse.redirect(new URL(`${origin}/login`))
  }

  if (isAuth && isAuthPage) {
    return NextResponse.redirect(new URL(`${origin}/publish`))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
