import { extractItemId, extractShopAndItemId, resolveShopeeUrl } from "@/lib/shopee"
import { extractShopeeItemId, isLikelyShopeeUrl } from "@/lib/shopee-url"

describe("extractShopeeItemId", () => {
  it("extracts item ID from standard Shopee URL with shop_id", () => {
    expect(extractShopeeItemId("https://shopee.com.br/product/i.123456789.58254530188")).toBe(
      "58254530188"
    )
  })

  it("extracts item ID from short URL shp.ee with i.shop.item pattern", () => {
    expect(extractShopeeItemId("https://shp.ee/abc123?i.1.999")).toBe("999")
  })

  it("extracts item ID from universal link with ?i=<id>", () => {
    expect(extractShopeeItemId("https://shopee.com.br/universal-link/abc?i=123456")).toBe(
      "123456"
    )
  })

  it("extracts item ID from legacy s.shopee.com.br/<short>/<id> form", () => {
    expect(extractShopeeItemId("https://s.shopee.com.br/abc/987654321")).toBe("987654321")
  })

  it("extracts item ID from a numeric product path", () => {
    expect(extractShopeeItemId("https://shopee.com.br/opaanlp/1672861664/40331456554?__mobile__=1")).toBe("40331456554")
  })

  it("extracts the shop and item IDs from a product path", () => {
    expect(extractShopAndItemId("https://shopee.com.br/product/1672861664/40331456554")).toEqual({
      shopId: "1672861664",
      itemId: "40331456554",
    })
  })

  it("keeps the old shopee module extractor compatible with all formats", () => {
    expect(extractItemId("https://s.shopee.com.br/abc/987654321")).toBe("987654321")
  })

  it("resolves a short affiliate URL to its product URL", async () => {
    const originalFetch = global.fetch
    global.fetch = jest.fn().mockResolvedValue({
      url: "https://shopee.com.br/opaanlp/1672861664/40331456554?__mobile__=1",
      body: { cancel: jest.fn().mockResolvedValue(undefined) },
    }) as unknown as typeof fetch

    await expect(resolveShopeeUrl("https://s.shopee.com.br/1BNPoBK5nq")).resolves.toContain(
      "/1672861664/40331456554",
    )
    expect(global.fetch).toHaveBeenCalledWith(
      "https://s.shopee.com.br/1BNPoBK5nq",
      expect.objectContaining({ method: "HEAD", redirect: "follow" }),
    )
    global.fetch = originalFetch
  })

  it("does not make a network request for a complete product URL", async () => {
    const originalFetch = global.fetch
    const fetchMock = jest.fn()
    global.fetch = fetchMock as unknown as typeof fetch

    await expect(resolveShopeeUrl("https://shopee.com.br/product/1672861664/40331456554")).resolves.toContain(
      "/1672861664/40331456554",
    )
    expect(fetchMock).not.toHaveBeenCalled()
    global.fetch = originalFetch
  })


  it("returns null for malformed URL", () => {
    expect(extractShopeeItemId("shopee.com.br")).toBeNull()
  })

  it("returns null for empty string", () => {
    expect(extractShopeeItemId("")).toBeNull()
  })

  it("returns null for Shopee URL without item pattern", () => {
    expect(extractShopeeItemId("https://shopee.com.br/cart")).toBeNull()
  })

  it("extracts item ID even when shop_id segment is large", () => {
    const hugeShopId = "98765432109876543210"
    const url = `https://shopee.com.br/p/i.${hugeShopId}.11111`
    expect(extractShopeeItemId(url)).toBe("11111")
  })
})

describe("isLikelyShopeeUrl", () => {
  it("returns true for shopee.com.br", () => {
    expect(isLikelyShopeeUrl("https://shopee.com.br/product/x")).toBe(true)
  })

  it("returns true for shp.ee short URLs", () => {
    expect(isLikelyShopeeUrl("https://shp.ee/abc")).toBe(true)
  })

  it("returns true for s.shopee.com.br", () => {
    expect(isLikelyShopeeUrl("https://s.shopee.com.br/abc")).toBe(true)
  })

  it("returns false for non-Shopee URLs", () => {
    expect(isLikelyShopeeUrl("https://amazon.com.br/x")).toBe(false)
    expect(isLikelyShopeeUrl("https://mercadolivre.com.br/x")).toBe(false)
  })

  it("is case-insensitive on domain", () => {
    expect(isLikelyShopeeUrl("https://SHOPEE.com.br/x")).toBe(true)
  })

  it("rejects a lookalike domain", () => {
    expect(isLikelyShopeeUrl("https://not-shopee.com.br/x")).toBe(false)
    expect(isLikelyShopeeUrl("https://shopee.com.br.attacker.test/x")).toBe(false)
  })
  it("returns false for empty input", () => {
    expect(isLikelyShopeeUrl("")).toBe(false)
  })
})
