// Shopee URL item ID extraction. Used internally by execute pipeline to
// build short links and for analytics attribution.
//
// Shopee URL formats observed:
//   - https://shopee.com.br/product/i.{shop_id}.{item_id} (standard)
//   - https://shopee.com.br/product/{shop_id}/{item_id}   (product link)
//   - https://shopee.com.br/universal-link/{...}?i={item_id} (mobile universal)
//   - https://s.shopee.com.br/{short}/{item_id}            (legacy short)
//
// A short affiliate URL such as `s.shopee.com.br/1BNPoBK5nq` has no item ID
// in its path; the caller must follow its redirect before extracting the ID.

export interface ShopeeIds {
  shopId: string
  itemId: string
}

export function extractShopeeShopAndItemId(url: string): ShopeeIds | null {
  if (!url || !isLikelyShopeeUrl(url)) return null
  let decoded = url
  try { decoded = decodeURIComponent(url) } catch {}

  // Match i.<digits>.<digits> pattern (standard and short URLs)
  const stdMatch = decoded.match(/i\.(\d+)\.(\d+)/)
  if (stdMatch) return { shopId: stdMatch[1], itemId: stdMatch[2] }

  // Product links and redirect targets end in /<shop_id>/<item_id>. This also
  // covers paths such as /opaanlp/1672861664/40331456554.
  try {
    const segments = new URL(decoded).pathname.split("/").filter(Boolean)
    for (let i = segments.length - 2; i >= 0; i -= 1) {
      if (/^\d+$/.test(segments[i]) && /^\d+$/.test(segments[i + 1])) {
        return { shopId: segments[i], itemId: segments[i + 1] }
      }
    }
  } catch {}

  return null
}

export function extractShopeeItemId(url: string): string | null {
  if (!url || !isLikelyShopeeUrl(url)) return null
  let decoded = url
  try { decoded = decodeURIComponent(url) } catch {}

  const ids = extractShopeeShopAndItemId(decoded)
  if (ids) return ids.itemId

  // Universal link form: ?i=<digits>
  const universalMatch = decoded.match(/[?&]i=(\d+)/)
  if (universalMatch) return universalMatch[1]

  // Legacy s.shopee.com.br/<short>/<id>
  const legacyMatch = decoded.match(/s\.shopee\.com\.br\/[^/]+\/(\d+)/)
  if (legacyMatch) return legacyMatch[1]

  return null
}

export function isLikelyShopeeUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase().replace(/\.$/, "")
    return ["shp.ee", "s.shopee.com.br", "shopee.com.br", "www.shopee.com.br"].includes(hostname)
  } catch {
    return false
  }
}
