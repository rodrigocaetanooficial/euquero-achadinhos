import { parseRange } from "./media-storage"

// O <video> do Chrome manda Range; sem 206 (e com o range certo) não pinta o
// quadro de prévia nem permite arrastar a linha do tempo.
describe("parseRange", () => {
  const SIZE = 1000

  it("sem header → null (200, arquivo inteiro)", () => {
    expect(parseRange(null, SIZE)).toBeNull()
    expect(parseRange("", SIZE)).toBeNull()
  })

  it("bytes=0- → arquivo inteiro em 206", () => {
    expect(parseRange("bytes=0-", SIZE)).toEqual({ start: 0, end: 999 })
  })

  it("bytes=0-1023 → corta no fim do arquivo", () => {
    expect(parseRange("bytes=0-1023", SIZE)).toEqual({ start: 0, end: 999 })
  })

  it("bytes=100-199 → fatia exata (índices inclusivos)", () => {
    expect(parseRange("bytes=100-199", SIZE)).toEqual({ start: 100, end: 199 })
  })

  it("bytes=-200 → últimos 200 bytes (sufixo)", () => {
    expect(parseRange("bytes=-200", SIZE)).toEqual({ start: 800, end: 999 })
  })

  it("sufixo maior que o arquivo → começa em 0", () => {
    expect(parseRange("bytes=-5000", SIZE)).toEqual({ start: 0, end: 999 })
  })

  it("start além do fim, invertido ou lixo → invalid (416)", () => {
    expect(parseRange("bytes=1000-", SIZE)).toBe("invalid")
    expect(parseRange("bytes=500-100", SIZE)).toBe("invalid")
    expect(parseRange("bytes=-", SIZE)).toBe("invalid")
    expect(parseRange("bytes=0-", 0)).toBe("invalid")
    expect(parseRange("items=0-10", SIZE)).toBe("invalid")
    expect(parseRange("bytes=abc-def", SIZE)).toBe("invalid")
  })
})
