import { prisma } from "@/lib/prisma"
import { randomBytes } from "crypto"

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
const CODE_LENGTH = 6
const MAX_ATTEMPTS = 5

function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3003").replace(/\/$/, "")
}

function generateShortCode(): string {
  const bytes = randomBytes(CODE_LENGTH)
  let code = ""
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length]
  }
  return code
}

/**
 * Find an existing short link for this product (and user) or create a new one.
 * Returns the public short URL (<SITE_URL>/<code>) and the link id.
 */
export async function ensureShortLink(
  userId: string,
  productUrl: string,
  productName: string | null,
): Promise<{ id: string; shortCode: string; shortUrl: string }> {
  const siteUrl = getSiteUrl()
  const existing = await prisma.link.findFirst({
    where: { userId, productUrl },
    select: { id: true, shortCode: true, productName: true },
  })
  if (existing) {
    if (productName && !existing.productName) {
      await prisma.link.update({
        where: { id: existing.id },
        data: { productName },
      })
    }
    return {
      id: existing.id,
      shortCode: existing.shortCode,
      shortUrl: `${siteUrl}/${existing.shortCode}`,
    }
  }

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const shortCode = generateShortCode()
    try {
      const link = await prisma.link.create({
        data: { userId, productUrl, productName, shortCode },
        select: { id: true, shortCode: true },
      })
      return {
        id: link.id,
        shortCode: link.shortCode,
        shortUrl: `${siteUrl}/${link.shortCode}`,
      }
    } catch (e) {
      const msg = (e as Error).message
      if (msg.includes("UNIQUE") || msg.includes("Unique")) continue
      throw e
    }
  }
  throw new Error("Não foi possível gerar short code único")
}
