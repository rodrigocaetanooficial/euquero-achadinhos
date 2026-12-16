import { setupCommentAutomation } from "./sendpulse"

const OLD_BLOCK_UUID = "11111111-1111-1111-1111-111111111111"
const OLD_SECOND_UUID = "22222222-2222-2222-2222-222222222222"

// Fluxo-modelo como a SendPulse devolve: o link do produto está escrito no
// texto e os botões apontam para blocos por UUID.
const template = {
  _id: "tpl", user_id: 1, bot_id: "bot", name: "Comentário: quero", status: 1,
  draft: null, triggers: [{ id: "gatilho-antigo" }], folder_id: "pasta",
  created_at: "2026-09-23T20:25:22+00:00", statistics: { sent: 0 },
  blocks: [
    { id: OLD_BLOCK_UUID, key: 0, message: { message: { text: "Oi! Me segue antes 😊" } } },
    {
      id: OLD_SECOND_UUID, key: 1,
      buttons: [{ data: { to_block: 0, to_block_id: OLD_BLOCK_UUID } }],
      messages: [{ text: "Aqui está o link: https://s.shopee.com.br/1LfkBREbqE" }],
    },
  ],
  data: { operators: [{ external_id: OLD_BLOCK_UUID }, { external_id: OLD_SECOND_UUID }] },
}

type ChainBody = {
  _id?: string
  triggers?: unknown
  folder_id?: string
  blocks: Array<{ id: string; buttons: Array<{ data: { to_block_id: string } }> }>
  data: { operators: Array<{ external_id: string }> }
}
type TriggerBody = {
  type: number; status: number; name: string; keywords: string[]
  keywords_search_type: number; media_ids: string[]; is_public_reply: boolean; replies: string[]
}

function mockApi(overrides: { existingTriggerForMedia?: string } = {}) {
  const calls: Array<{ method: string; url: string; body: ChainBody | TriggerBody }> = []
  global.fetch = jest.fn(async (url: string, init: { method?: string; body?: string } = {}) => {
    const method = init.method || "GET"
    const body = init.body ? JSON.parse(init.body) : undefined
    calls.push({ method, url, body })
    const reply = (data: unknown) => ({ ok: true, status: 200, text: async () => JSON.stringify({ success: true, data }) })

    if (url.endsWith("/triggers?size=200")) {
      const list = overrides.existingTriggerForMedia ? [{ _id: "x", media_ids: [overrides.existingTriggerForMedia] }] : []
      return reply({ list })
    }
    if (method === "GET" && url.includes("/chains/")) return reply(template)
    if (url.endsWith("/chains") && method === "POST") return reply({ _id: "fluxo-novo" })
    if (url.endsWith("/triggers") && method === "POST") return reply({ _id: "gatilho-novo" })
    return reply(true) // vínculo e DELETE
  }) as unknown as typeof fetch
  return calls
}

describe("setupCommentAutomation", () => {
  beforeEach(() => { process.env.SENDPULSE_API_KEY = "chave-de-teste" })
  afterEach(() => { jest.restoreAllMocks() })

  it("cria fluxo + gatilho + vínculo, com o link novo e UUIDs próprios", async () => {
    const calls = mockApi()
    const r = await setupCommentAutomation({
      mediaId: "18585287470066239", link: "https://example.com/wkIfjF", label: "Organizador",
    })

    expect(r).toEqual({ triggerId: "gatilho-novo", chainId: "fluxo-novo" })
    expect(calls.map((c) => `${c.method} ${c.url.replace(/^.*\/instagram-service\/bots\/\w+/, "")}`)).toEqual([
      "GET /triggers?size=200",
      "GET /chains/6ab435b23a96d38b280c4125",
      "POST /chains",
      "POST /triggers",
      "POST /triggers/gatilho-novo/chains/fluxo-novo",
    ])

    // link do post trocado no texto do fluxo
    const chain = calls.find((c) => c.method === "POST" && c.url.endsWith("/chains"))!.body as ChainBody
    expect(JSON.stringify(chain)).toContain("https://example.com/wkIfjF")
    expect(JSON.stringify(chain)).not.toContain("s.shopee.com.br")

    // UUIDs novos, mas o botão continua apontando para o bloco certo
    const [novoPrimeiro, novoSegundo] = chain.blocks.map((b) => b.id)
    expect(novoPrimeiro).not.toBe(OLD_BLOCK_UUID)
    expect(novoSegundo).not.toBe(OLD_SECOND_UUID)
    expect(chain.blocks[1].buttons[0].data.to_block_id).toBe(novoPrimeiro)
    expect(chain.data.operators[0].external_id).toBe(novoPrimeiro)

    // nada do fluxo original vai junto
    expect(chain._id).toBeUndefined()
    expect(chain.triggers).toBeUndefined()
    expect(chain.folder_id).toBeUndefined()

    // gatilho: palavra-chave, post, resposta pública com variações
    const trigger = calls.find((c) => c.method === "POST" && c.url.endsWith("/triggers"))!.body
    expect(trigger).toMatchObject({
      type: 11, status: 1, keywords: ["quero"], keywords_search_type: 2,
      media_ids: ["18585287470066239"], is_public_reply: true,
    })
    expect(trigger.replies.length).toBeGreaterThan(1)
    expect(trigger.name).toContain("Organizador")
  })

  it("não duplica gatilho quando o post já tem automação", async () => {
    const calls = mockApi({ existingTriggerForMedia: "18585287470066239" })
    expect(await setupCommentAutomation({ mediaId: "18585287470066239", link: "https://example.com/x" })).toBeNull()
    expect(calls.filter((c) => c.method === "POST")).toEqual([])
  })

  it("não quebra a publicação quando a API falha", async () => {
    global.fetch = jest.fn(async () => ({
      ok: false, status: 500, text: async () => '{"message":"Server Error"}',
    })) as unknown as typeof fetch
    expect(await setupCommentAutomation({ mediaId: "1", link: "https://example.com/x" })).toBeNull()
  })

  it("sem chave configurada, não chama a API", async () => {
    delete process.env.SENDPULSE_API_KEY
    const calls = mockApi()
    expect(await setupCommentAutomation({ mediaId: "1", link: "https://example.com/x" })).toBeNull()
    expect(calls).toEqual([])
  })
})
