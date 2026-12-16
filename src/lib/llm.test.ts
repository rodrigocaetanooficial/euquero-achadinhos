import { parseCopyContent, ensureLineBreaks, fallbackCopy, parseCurationVerdict } from "@/lib/llm"

describe("parseCopyContent", () => {
  it("parses valid JSON object into CopyResult fields", () => {
    const json = JSON.stringify({
      intro: "Olá",
      beneficios: "Linha1\nLinha2",
      cta: "Compre já",
      hashtags: "#x #y",
    })
    const result = parseCopyContent(json)
    expect(result.intro).toBe("Olá")
    expect(result.beneficios).toBe("Linha1\nLinha2")
    expect(result.cta).toBe("Compre já")
    expect(result.hashtags).toBe("#x #y")
  })

  it("falls back gracefully when JSON is invalid", () => {
    const result = parseCopyContent("não é json válido")
    expect(result.intro.length).toBeGreaterThan(0)
    expect(result.intro.length).toBeLessThanOrEqual(200)
    expect(result.beneficios).toBe("")
    expect(result.cta).toBe("")
    expect(result.hashtags).toBe("")
  })

  it("uses empty strings when JSON fields are missing", () => {
    const json = JSON.stringify({ intro: "apenas intro" })
    const result = parseCopyContent(json)
    expect(result.intro).toBe("apenas intro")
    expect(result.beneficios).toBe("")
    expect(result.cta).toBe("")
    expect(result.hashtags).toBe("")
  })

  it("truncates intro to 200 chars in invalid-JSON fallback", () => {
    const longText = "x".repeat(500)
    const result = parseCopyContent(longText)
    expect(result.intro.length).toBe(200)
  })

  it("returns empty strings when given empty input", () => {
    const result = parseCopyContent("")
    expect(result.intro.length).toBeLessThanOrEqual(200)
    expect(result.beneficios).toBe("")
  })
})

describe("ensureLineBreaks", () => {
  const MUSCLE = "\u{1F4AA}" // 💪
  const MAGNIFIER = "\u{1F50D}" // 🔍
  const DIZZY = "\u{1F4AB}" // 💫
  const STAR = "\u{2B50}" // ⭐
  const FIRE = "\u{1F525}" // 🔥
  const BULB = "\u{1F4A1}" // 💡
  const CHECK = "\u{2705}" // ✅

  it("preserves text that already has line breaks", () => {
    const input = `${MUSCLE} Linha 1\n${MAGNIFIER} Linha 2\n${DIZZY} Linha 3`
    expect(ensureLineBreaks(input)).toBe(input)
  })

  it("splits on emoji boundary when text is jammed together", () => {
    const input = `${MUSCLE} Fácil de usar ${MAGNIFIER} Fórmula avançada ${DIZZY} 1 litro`
    const result = ensureLineBreaks(input)
    const lines = result.split("\n").filter((l) => l.trim().length > 0)
    expect(lines.length).toBeGreaterThanOrEqual(2)
    expect(result).toContain(MUSCLE)
    expect(result).toContain(MAGNIFIER)
    expect(result).toContain(DIZZY)
  })

  it("returns empty string for empty input", () => {
    expect(ensureLineBreaks("")).toBe("")
  })

  it("does not add leading newline", () => {
    expect(ensureLineBreaks(`${MUSCLE} teste`).startsWith("\n")).toBe(false)
  })

  it("supports common marketing emojis", () => {
    const input = `${CHECK} Item A ${STAR} Item B ${FIRE} Item C ${BULB} Item D`
    const result = ensureLineBreaks(input)
    const lines = result.split("\n").filter((l) => l.trim().length > 0)
    expect(lines.length).toBeGreaterThanOrEqual(3)
  })
})

describe("fallbackCopy", () => {
  it("formats price in BRL (comma as decimal separator)", () => {
    const result = fallbackCopy("Produto Teste", 99.9)
    expect(result.intro).toContain("99,90")
    expect(result.intro).toContain("Produto Teste")
  })

  it("formats integer prices with two decimals", () => {
    const result = fallbackCopy("Item", 50)
    expect(result.intro).toContain("50,00")
  })

  it("formats zero price as 0,00", () => {
    const result = fallbackCopy("Grátis", 0)
    expect(result.intro).toContain("0,00")
  })

  it("returns non-empty beneficios, cta, and hashtags", () => {
    const result = fallbackCopy("X", 10)
    expect(result.beneficios.length).toBeGreaterThan(0)
    expect(result.cta.length).toBeGreaterThan(0)
    expect(result.hashtags.length).toBeGreaterThan(0)
  })
})

describe("parseCurationVerdict (segunda opinião de IA)", () => {
  it("lê o JSON que o prompt pede", () => {
    const v = parseCurationVerdict(JSON.stringify({
      utility: 18, innovation: 17, visual_appeal: 13,
      social_potential: 14, editorial_fit: "high",
      reasons: ["produto útil", "bom visual"],
    }))
    expect(v).not.toBeNull()
    expect(v!.utility).toBe(18)
    expect(v!.editorial_fit).toBe("high")
    expect(v!.reasons).toHaveLength(2)
  })

  it("descarta JSON inválido em vez de chutar número", () => {
    expect(parseCurationVerdict("não é json")).toBeNull()
    expect(parseCurationVerdict("{ quebrado")).toBeNull()
  })

  it("aceita JSON embrulhado em cerca de código", () => {
    const v = parseCurationVerdict('```json\n{"utility": 9, "editorial_fit": "low"}\n```')
    expect(v?.utility).toBe(9)
    expect(v?.editorial_fit).toBe("low")
  })

  it("limita nota fora da faixa 0-20 (nunca deixa estourar o bônus)", () => {
    const v = parseCurationVerdict('{"utility": 90, "innovation": -5, "visual_appeal": "x"}')
    expect(v!.utility).toBe(20)
    expect(v!.innovation).toBe(0)
    expect(v!.visual_appeal).toBe(0)
  })

  it("trata editorial_fit desconhecido como medium", () => {
    expect(parseCurationVerdict('{"editorial_fit": "ótimo"}')!.editorial_fit).toBe("medium")
  })

  it("ignora reasons que não são texto", () => {
    const v = parseCurationVerdict('{"reasons": ["ok", 42, null, "segundo"]}')
    expect(v!.reasons).toEqual(["ok", "segundo"])
  })
})
