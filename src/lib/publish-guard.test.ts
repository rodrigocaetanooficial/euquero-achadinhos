import {
  describeCopyProblem,
  describeProductProblem,
  isPlaceholderTitle,
  isValidPrice,
} from "@/lib/publish-guard"

describe("isValidPrice", () => {
  it("aceita preço positivo", () => {
    expect(isValidPrice(17.72)).toBe(true)
    expect(isValidPrice(0.01)).toBe(true)
  })

  it("recusa zero, negativo, NaN e não-número", () => {
    for (const v of [0, -1, NaN, Infinity, null, undefined, "17.72"]) {
      expect(isValidPrice(v)).toBe(false)
    }
  })
})

describe("isPlaceholderTitle", () => {
  it("reconhece o placeholder e o vazio", () => {
    expect(isPlaceholderTitle("Produto Shopee")).toBe(true)
    expect(isPlaceholderTitle("  produto shopee ")).toBe(true)
    expect(isPlaceholderTitle("")).toBe(true)
    expect(isPlaceholderTitle(null)).toBe(true)
  })

  it("aceita nome real", () => {
    expect(isPlaceholderTitle("Fone Bluetooth TWS")).toBe(false)
  })
})

describe("describeProductProblem", () => {
  it("bloqueia quando a API não devolveu produto", () => {
    expect(describeProductProblem(null)).toMatch(/não retornado/)
  })

  it("bloqueia preço zero — o sintoma do R$ 0,00", () => {
    expect(describeProductProblem({ productName: "Fone", price: 0 })).toMatch(/preço inválido/)
  })

  it("bloqueia nome ausente", () => {
    expect(describeProductProblem({ productName: "", price: 10 })).toMatch(/nome/)
  })

  it("libera produto completo", () => {
    expect(describeProductProblem({ productName: "Fone", price: 10 })).toBeNull()
  })
})

describe("describeCopyProblem", () => {
  const title = "Fone Bluetooth TWS"
  const good = {
    intro: "Fone Bluetooth TWS com cancelamento de ruído por apenas R$ 17,72!",
    beneficios: "Bateria longa\nConexão estável",
    cta: "Clique no link e aproveite",
  }

  it("aprova descrição específica com preço correto", () => {
    expect(describeCopyProblem(good, title, 17.72)).toBeNull()
  })

  it("reprova ausência de descrição", () => {
    expect(describeCopyProblem(null, title, 17.72)).toMatch(/nenhum provedor/)
  })

  it("reprova descrição vazia ou curta", () => {
    expect(describeCopyProblem({ intro: "Oferta!", beneficios: "", cta: "" }, title, 10)).toMatch(/vazia/)
  })

  it("reprova descrição anunciando R$ 0,00", () => {
    const bad = { ...good, intro: "Produto imperdível por apenas R$ 0,00, corre!" }
    expect(describeCopyProblem(bad, title, 17.72)).toMatch(/R\$ 0,00/)
  })

  it("reprova descrição genérica com 'Produto Shopee'", () => {
    const bad = { ...good, intro: "Confira esse Produto Shopee incrível com preço baixo!" }
    expect(describeCopyProblem(bad, title, 17.72)).toMatch(/genérico/)
  })

  it("não confunde o placeholder quando o próprio nome é genérico", () => {
    const copy = { ...good, intro: "Produto Shopee em promoção com preço baixo hoje!" }
    expect(describeCopyProblem(copy, "Produto Shopee", 17.72)).toBeNull()
  })
})
