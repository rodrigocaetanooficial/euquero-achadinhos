import { auth } from "@/lib/auth"
import { extractApiKey, validateApiKey } from "@/lib/api-key"
import { NextResponse } from "next/server"

type ApiUser = { id: string; username: string; role: string }

export async function authenticate(request: Request): Promise<ApiUser | NextResponse> {
  // Try API key first (for programmatic access)
  const apiKey = extractApiKey(request)
  if (apiKey) {
    const user = await validateApiKey(apiKey)
    if (user) return user
    return NextResponse.json({ error: "API key inválida" }, { status: 401 })
  }

  // Try session
  const session = await auth()
  if (session?.user) {
    return {
      id: (session.user as { id?: string }).id ?? "",
      username: session.user.name ?? "unknown",
      role: (session.user as { role?: string }).role ?? "user",
    }
  }

  return NextResponse.json({ error: "Não autorizado" }, { status: 401 })
}
