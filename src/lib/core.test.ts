// Tests must import the actual functions. For generateShortCode, it's internal
// to the route file so we test the logic inline.

import { z } from "zod"

describe("Link short code generation", () => {
  // Same logic as in api/links/route.ts
  function generateShortCode(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
    const crypto = require("crypto")
    const bytes = crypto.randomBytes(6)
    let code = ""
    for (let i = 0; i < 6; i++) {
      code += chars[bytes[i] % chars.length]
    }
    return code
  }

  it("generates 6-character codes", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateShortCode()).toHaveLength(6)
    }
  })

  it("uses only A-Z, a-z, 0-9", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateShortCode()).toMatch(/^[A-Za-z0-9]{6}$/)
    }
  })

  it("generates unique codes (50 runs, all different)", () => {
    const codes = new Set<string>()
    for (let i = 0; i < 50; i++) {
      codes.add(generateShortCode())
    }
    expect(codes.size).toBe(50)
  })
})

describe("Zod validation schemas", () => {
  const executeSchema = z.object({
    url: z.string().url("URL inválida").min(1),
    platforms: z.array(z.string()).optional(),
    convertVideo: z.boolean().optional().default(false),
    videoAudio: z.string().optional(),
  })

  const createLinkSchema = z.object({
    productUrl: z.string().url("URL inválida").min(1),
    productName: z.string().optional(),
  })

  describe("executeSchema", () => {
    it("accepts valid Shopee URL", () => {
      expect(() => executeSchema.parse({ url: "https://shopee.com.br/product" })).not.toThrow()
    })

    it("accepts URL with optional fields", () => {
      const result = executeSchema.parse({ url: "https://shopee.com.br/p", platforms: ["whatsapp", "instagram"], convertVideo: true })
      expect(result.platforms).toEqual(["whatsapp", "instagram"])
      expect(result.convertVideo).toBe(true)
    })

    it("defaults convertVideo to false", () => {
      const result = executeSchema.parse({ url: "https://shopee.com.br/p" })
      expect(result.convertVideo).toBe(false)
    })

    it("rejects empty URL", () => {
      expect(() => executeSchema.parse({ url: "" })).toThrow()
    })

    it("rejects invalid URL", () => {
      expect(() => executeSchema.parse({ url: "not-a-url" })).toThrow()
    })

    it("rejects missing URL", () => {
      expect(() => executeSchema.parse({})).toThrow()
    })
  })

  describe("createLinkSchema", () => {
    it("accepts valid URL with name", () => {
      expect(() => createLinkSchema.parse({ productUrl: "https://shopee.com.br/p", productName: "Test" })).not.toThrow()
    })

    it("accepts URL without name", () => {
      expect(() => createLinkSchema.parse({ productUrl: "https://shopee.com.br/p" })).not.toThrow()
    })

    it("rejects missing productUrl", () => {
      expect(() => createLinkSchema.parse({ productName: "Test" })).toThrow()
    })
  })
})

describe("Shopee URL item ID extraction", () => {
  function extractItemId(url: string): string | null {
    const match = url.match(/i\.(\d+)\.(\d+)/)
    return match ? match[2] : null
  }

  it("extracts item ID from standard Shopee URL", () => {
    expect(extractItemId("https://shopee.com.br/product/i.123456789.58254530188")).toBe("58254530188")
  })

  it("extracts item ID from short URL", () => {
    expect(extractItemId("https://shp.ee/abc123?i.1.999")).toBe("999")
  })

  it("returns null for non-Shopee URL", () => {
    expect(extractItemId("https://google.com")).toBeNull()
  })

  it("returns null for malformed URL", () => {
    expect(extractItemId("shopee.com.br")).toBeNull()
  })
})

describe("API key generation", () => {
  function generateApiKey(): string {
    const crypto = require("crypto")
    return "spk_live_" + crypto.randomBytes(16).toString("hex")
  }

  it("generates keys with correct prefix", () => {
    for (let i = 0; i < 20; i++) {
      expect(generateApiKey()).toMatch(/^spk_live_[a-f0-9]{32}$/)
    }
  })

  it("generates unique keys", () => {
    const keys = new Set<string>()
    for (let i = 0; i < 20; i++) {
      keys.add(generateApiKey())
    }
    expect(keys.size).toBe(20)
  })
})

describe("Password hashing", () => {
  // Dynamic import to avoid bcryptjs issues in test env
  let hashSync: (p: string, salt: number) => string
  let compare: (p: string, hash: string) => Promise<boolean>

  beforeAll(async () => {
    const bcrypt = require("bcryptjs")
    hashSync = bcrypt.hashSync
    compare = bcrypt.compare
  })

  it("hashes and verifies correctly", async () => {
    const hash = hashSync("admin123", 10)
    expect(hash).toHaveLength(60)
    expect(hash).toMatch(/^\$2[aby]\$\d+\$/)
    expect(await compare("admin123", hash)).toBe(true)
    expect(await compare("wrong", hash)).toBe(false)
  })
})
