import crypto from "crypto"
import {
  extractShopeeItemId,
  extractShopeeShopAndItemId,
  isLikelyShopeeUrl,
} from "@/lib/shopee-url"

const SHOPEE_API_URL = "https://open-api.affiliate.shopee.com.br/graphql"

function sign(appId: string, timestamp: number, body: string, secret: string): string {
  const raw = `${appId}${timestamp}${body}${secret}`
  return crypto.createHash("sha256").update(raw).digest("hex")
}

function authHeader(appId: string, timestamp: number, signature: string): string {
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`
}

export interface ShopeeProduct {
  productName: string
  price: number
  imageUrl: string
  images: string[]
  videoUrl: string
  offerLink: string
  shortLink: string
}

export function extractItemId(url: string): string | null {
  return extractShopeeItemId(url)
}

export function extractShopAndItemId(url: string): { shopId: string; itemId: string } | null {
  return extractShopeeShopAndItemId(url)
}

export async function fetchProductImages(url: string): Promise<{ images: string[]; videoUrl: string }> {
  const ids = extractShopAndItemId(url)
  if (!ids) return { images: [], videoUrl: "" }

  try {
    const res = await fetch(
      `https://shopee.com.br/api/v4/item/get?itemid=${ids.itemId}&shopid=${ids.shopId}`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "application/json",
          "Referer": `https://shopee.com.br/product-i.${ids.shopId}.${ids.itemId}`,
          "X-Requested-With": "XMLHttpRequest",
          "Cookie": "SPC_F=placeholder",
        },
        signal: AbortSignal.timeout(15000),
      },
    )

    if (!res.ok) return { images: [], videoUrl: "" }

    const data = await res.json() as {
      code?: number
      data?: { item?: { images?: string[]; video?: { url?: string; basic?: { url?: string } }; videos?: Array<{ url?: string; basic?: { url?: string } }> } }
    }

    if (data.code !== 0 || !data.data?.item) return { images: [], videoUrl: "" }

    const item = data.data.item
    const images = (item.images || [])
      .map((img) => (img.startsWith("http") ? img : `https://cf.shopee.com.br/${img}`))
      .filter(Boolean)

    let videoUrl = ""
    if (item.video?.url) {
      videoUrl = item.video.url
    } else if (item.video?.basic?.url) {
      videoUrl = item.video.basic.url
    } else if (item.videos && item.videos.length > 0) {
      videoUrl = item.videos[0]?.url || item.videos[0]?.basic?.url || ""
    }

    return { images, videoUrl }
  } catch {
    return { images: [], videoUrl: "" }
  }
}

async function callShopee(query: string, appId: string, secret: string): Promise<unknown> {
  const timestamp = Math.floor(Date.now() / 1000)
  const body = JSON.stringify({ query })
  const signature = sign(appId, timestamp, body, secret)
  const auth = authHeader(appId, timestamp, signature)

  const res = await fetch(SHOPEE_API_URL, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body,
    signal: AbortSignal.timeout(30000),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new Error(`Shopee API ${res.status}: ${text.slice(0, 200)}`)
  }

  return res.json()
}

export async function resolveShopeeUrl(url: string): Promise<string> {
  if (extractItemId(url) || !isLikelyShopeeUrl(url)) return url

  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml",
  }

  // Short affiliate links normally redirect with HEAD. Use GET only when the
  // host refuses HEAD; never treat the short URL itself as a product URL.
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const res = await fetch(url, {
        method,
        redirect: "follow",
        headers,
        signal: AbortSignal.timeout(10000),
      })
      const resolvedUrl = res.url
      await res.body?.cancel()
      if (extractItemId(resolvedUrl)) return resolvedUrl
    } catch {}
  }

  return url
}

async function fetchProductOnce(
  itemId: string,
  originUrl: string,
  productUrl: string,
  id: string,
  sec: string,
): Promise<ShopeeProduct | null> {
  const detailRes = await callShopee(
    `{ productOfferV2(itemId: ${itemId}) { nodes { productName price priceMin imageUrl offerLink } } }`,
    id, sec,
  )
  const detailData = detailRes as { data?: { productOfferV2?: { nodes?: Array<Record<string, unknown>> } } }
  const node = detailData?.data?.productOfferV2?.nodes?.[0]
  if (!node) return null

  // `price` pode vir ausente e `priceMin` (preço atual) preenchido. Antes o
  // pipeline caía em 0 e publicava R$ 0,00.
  const raw = node.price ?? node.priceMin
  const rawPrice = typeof raw === "number" ? raw : parseFloat(String(raw)) || 0

  let shortLink = ""
  try {
    shortLink = await generateShortLink(originUrl, id, sec)
  } catch {}

  let images: string[] = []
  let videoUrl = ""
  try {
    const result = await fetchProductImages(productUrl)
    images = result.images
    videoUrl = result.videoUrl
  } catch {}

  return {
    productName: String(node.productName || ""),
    price: rawPrice,
    imageUrl: String(node.imageUrl || ""),
    images,
    videoUrl,
    offerLink: String(node.offerLink || ""),
    shortLink: shortLink || String(node.offerLink || originUrl),
  }
}

export async function fetchProduct(url: string, appId?: string, secret?: string): Promise<ShopeeProduct | null> {
  const id = appId || ""
  const sec = secret || ""
  if (!id || !sec) return null

  try {
    const productUrl = await resolveShopeeUrl(url)
    const itemId = extractItemId(productUrl)
    if (!itemId) return null

    // Uma segunda tentativa: a API devolve `nodes: []` de forma intermitente
    // para itens que existem, e uma resposta vazia virava anúncio sem preço.
    return (
      (await fetchProductOnce(itemId, url, productUrl, id, sec)) ||
      (await fetchProductOnce(itemId, url, productUrl, id, sec))
    )
  } catch (e) {
    console.error(`[shopee] fetchProduct failed: ${(e as Error).message}`)
    return null
  }
}

export async function generateShortLink(url: string, appId: string, secret: string): Promise<string> {
  const linkRes = await callShopee(
    `mutation { generateShortLink(input: { originLinks: ["${url}"], subIds: ["shopee-publisher"] }) { shortLinkList { shortLink } } }`,
    appId, secret,
  )
  const data = linkRes as { data?: { generateShortLink?: { shortLinkList?: Array<{ shortLink: string }> } } }
  return data?.data?.generateShortLink?.shortLinkList?.[0]?.shortLink || ""
}
