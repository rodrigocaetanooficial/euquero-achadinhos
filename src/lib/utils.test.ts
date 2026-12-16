import { graphHost } from "@/lib/utils"

describe("graphHost", () => {
  it("token de Pagina (EAAY...) vai para graph.facebook.com", () => {
    expect(graphHost("EAAYtest-token")).toBe(
      "https://graph.facebook.com/v22.0"
    )
  })

  it("token do Instagram Login (IG...) vai para graph.instagram.com", () => {
    expect(graphHost("IGQVtest-token")).toBe(
      "https://graph.instagram.com/v22.0"
    )
  })

  it("token vazio ou desconhecido nao quebra e cai no host do Facebook", () => {
    expect(graphHost("")).toBe("https://graph.facebook.com/v22.0")
    expect(graphHost("qualquer-coisa")).toBe("https://graph.facebook.com/v22.0")
  })
})
