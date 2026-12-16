import { checkFacebookComments, wantsLink } from "./fb-comment"

jest.mock("@/lib/prisma", () => ({
  prisma: {
    userPlatform: { findMany: jest.fn() },
    commentReply: { findUnique: jest.fn(), create: jest.fn() },
    executionResult: { findFirst: jest.fn() },
  },
}))

import { prisma } from "@/lib/prisma"

const mocked = prisma as unknown as {
  userPlatform: { findMany: jest.Mock }
  commentReply: { findUnique: jest.Mock; create: jest.Mock }
  executionResult: { findFirst: jest.Mock }
}

const FEED = {
  data: [
    {
      id: "post-1",
      comments: {
        data: [
          { id: "c-match", message: "Quero esse!", from: { id: "user-1" } },
          { id: "c-self", message: "quero", from: { id: "page-1" } },
          { id: "c-reply", message: "quero", from: { id: "user-2" }, parent: { id: "x" } },
          { id: "c-noise", message: "lindo demais", from: { id: "user-3" } },
        ],
      },
    },
  ],
}

describe("wantsLink", () => {
  it("casa 'quero' sem diferenciar maiúscula e ignora o resto", () => {
    expect(wantsLink("Quero!")).toBe(true)
    expect(wantsLink("eu quero o link")).toBe(true)
    expect(wantsLink("quero")).toBe(true)
    expect(wantsLink("lindo demais")).toBe(false)
    expect(wantsLink(null)).toBe(false)
    expect(wantsLink("sequer olhei")).toBe(false)
  })
})

describe("checkFacebookComments", () => {
  const graphCalls: Array<{ url: string; method: string; body?: unknown }> = []

  beforeEach(() => {
    jest.clearAllMocks()
    graphCalls.length = 0
    mocked.userPlatform.findMany.mockResolvedValue([
      { config: JSON.stringify({ fields: { access_token: "tok", page_id: "page-1" } }) },
    ])
    mocked.commentReply.findUnique.mockResolvedValue(null)
    mocked.commentReply.create.mockResolvedValue({})
    mocked.executionResult.findFirst.mockResolvedValue({
      execution: { link: { shortCode: "Ab12Cd" } },
    })
    global.fetch = jest.fn(async (url: string, init: { method?: string; body?: string } = {}) => {
      graphCalls.push({ url, method: init.method || "GET", body: init.body ? JSON.parse(init.body) : undefined })
      return { ok: true, status: 200, text: async () => JSON.stringify(FEED) }
    }) as unknown as typeof fetch
  })
  afterEach(() => jest.restoreAllMocks())

  it("responde só o comentário do produto: reply público + DM com o link", async () => {
    const r = await checkFacebookComments()
    expect(r).toEqual({ checked: 4, replied: 1, skipped: 3 })

    const posts = graphCalls.filter((c) => c.method === "POST")
    expect(posts.map((c) => c.url.replace(/\?.*/, ""))).toEqual([
      "https://graph.facebook.com/v22.0/c-match/comments",
      "https://graph.facebook.com/v22.0/me/messages",
    ])
    // DM leva o shortlink do produto
    expect(JSON.stringify(posts[1].body)).toContain("Ab12Cd")
    expect(JSON.stringify(posts[1].body)).toContain("c-match")
    expect(mocked.commentReply.create).toHaveBeenCalledTimes(1)
    expect(mocked.commentReply.create).toHaveBeenCalledWith({ data: { platform: "facebook", commentId: "c-match", postId: "post-1" } })
  })

  it("não reenvia quando o comentário já foi tratado", async () => {
    mocked.commentReply.findUnique.mockResolvedValue({ id: "x", commentId: "c-match" })
    const r = await checkFacebookComments()
    expect(r.replied).toBe(0)
    expect(graphCalls.filter((c) => c.method === "POST")).toEqual([])
    expect(mocked.commentReply.create).not.toHaveBeenCalled()
  })

  it("sem link mapeado, marca como tratado e não responde", async () => {
    mocked.executionResult.findFirst.mockResolvedValue(null)
    const r = await checkFacebookComments()
    expect(r.replied).toBe(0)
    expect(graphCalls.filter((c) => c.method === "POST")).toEqual([])
    expect(mocked.commentReply.create).toHaveBeenCalledTimes(1)
  })
})
