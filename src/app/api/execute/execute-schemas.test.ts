import { executeSchema, createLinkSchema } from "@/lib/schemas"
import { extractShopeeItemId } from "@/lib/shopee-url"

describe("executeSchema validation", () => {
  it("accepts a minimal valid Shopee URL", () => {
    const result = executeSchema.parse({
      url: "https://shopee.com.br/product/i.123.456",
    })
    expect(result.url).toBe("https://shopee.com.br/product/i.123.456")
    expect(result.platforms).toBeUndefined()
    expect(result.source).toBeUndefined()
  })

  it("accepts all optional fields", () => {
    const result = executeSchema.parse({
      url: "https://shopee.com.br/p",
      platforms: ["whatsapp", "instagram"],
      source: "hermes",
    })
    expect(result.platforms).toEqual(["whatsapp", "instagram"])
    expect(result.source).toBe("hermes")
  })

  it("rejects empty URL", () => {
    expect(() => executeSchema.parse({ url: "" })).toThrow()
  })

  it("rejects non-URL string", () => {
    expect(() => executeSchema.parse({ url: "not-a-url" })).toThrow()
  })

  it("rejects missing URL field", () => {
    expect(() => executeSchema.parse({})).toThrow()
  })

  it("accepts all four source values", () => {
    expect(() => executeSchema.parse({ url: "https://s.co/x", source: "manual" })).not.toThrow()
    expect(() => executeSchema.parse({ url: "https://s.co/x", source: "hermes" })).not.toThrow()
    expect(() => executeSchema.parse({ url: "https://s.co/x", source: "api" })).not.toThrow()
    expect(() => executeSchema.parse({ url: "https://s.co/x", source: "scheduler" })).not.toThrow()
  })

  it("rejects unknown source values", () => {
    expect(() =>
      executeSchema.parse({ url: "https://s.co/x", source: "random-source" })
    ).toThrow()
  })

  it("accepts platforms as array of strings", () => {
    const result = executeSchema.parse({
      url: "https://s.co/x",
      platforms: ["telegram", "facebook"],
    })
    expect(result.platforms).toHaveLength(2)
  })

  it("rejects non-array platforms", () => {
    expect(() =>
      executeSchema.parse({ url: "https://s.co/x", platforms: "whatsapp" })
    ).toThrow()
  })

  it("accepts TikTok confirmation options", () => {
    const result = executeSchema.parse({
      url: "https://s.co/x",
      tiktok: {
        privacy_level: "PUBLIC_TO_EVERYONE",
        disable_comment: false,
        disable_duet: true,
        disable_stitch: false,
        brand_content: false,
        brand_organic: true,
      },
    })
    expect(result.tiktok?.privacy_level).toBe("PUBLIC_TO_EVERYONE")
    expect(result.tiktok?.brand_organic).toBe(true)
  })

  it("rejects an unknown TikTok privacy level", () => {
    expect(() =>
      executeSchema.parse({ url: "https://s.co/x", tiktok: { privacy_level: "EVERYONE" } })
    ).toThrow()
  })

  it("keeps tiktok optional so automated publishes still work", () => {
    expect(executeSchema.parse({ url: "https://s.co/x" }).tiktok).toBeUndefined()
  })
})

describe("createLinkSchema validation", () => {
  it("requires productUrl", () => {
    expect(() =>
      createLinkSchema.parse({ productName: "Apenas nome" })
    ).toThrow()
  })

  it("accepts URL alone", () => {
    expect(() =>
      createLinkSchema.parse({ productUrl: "https://shopee.com.br/p" })
    ).not.toThrow()
  })

  it("accepts URL with optional name", () => {
    const result = createLinkSchema.parse({
      productUrl: "https://shopee.com.br/p",
      productName: "Produto X",
    })
    expect(result.productName).toBe("Produto X")
  })

  it("rejects invalid URL for productUrl", () => {
    expect(() =>
      createLinkSchema.parse({ productUrl: "not-a-url" })
    ).toThrow()
  })
})

describe("source inference from Authorization header", () => {
  function inferSource(authHeader: string | null): string {
    return authHeader ? "api" : "manual"
  }

  it("returns 'api' when Authorization header present", () => {
    expect(inferSource("Bearer spk_live_abc123")).toBe("api")
  })

  it("returns 'manual' when Authorization header absent", () => {
    expect(inferSource(null)).toBe("manual")
  })

  it("returns 'manual' when Authorization empty", () => {
    expect(inferSource("")).toBe("manual")
  })

  it("respects explicit source in body over header inference", () => {
    // Logic in execute/route.ts: `input.source || (authHeader ? 'api' : 'manual')`
    const header = "Bearer xxx"
    const explicitSource: string = "hermes"
    const resolved = explicitSource || inferSource(header)
    expect(resolved).toBe("hermes")
  })
})
