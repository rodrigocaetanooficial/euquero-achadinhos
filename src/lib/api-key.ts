import { prisma } from "@/lib/prisma"

export async function validateApiKey(apiKey: string) {
  if (!apiKey) return null

  const user = await prisma.user.findUnique({
    where: { apiKey },
    select: { id: true, username: true, role: true, enabled: true },
  })

  if (!user || !user.enabled) return null
  return user
}

export function extractApiKey(request: Request): string | null {
  const auth = request.headers.get("authorization")
  if (!auth) return null

  const [scheme, token] = auth.split(" ")
  if (scheme.toLowerCase() !== "bearer" || !token) return null

  return token
}
