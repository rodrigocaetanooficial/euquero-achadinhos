import {
  findNextPendingProduct,
  countPending,
  markPublished,
  markFailed,
  isValidQueueShape,
  minIntervalBlock,
  type HermesQueue,
} from "@/lib/hermes-queue"

const sampleQueue = (): HermesQueue => ({
  products: [
    { url: "https://shopee.com.br/p1", name: "Item 1", status: "published" },
    { url: "https://shopee.com.br/p2", name: "Item 2", status: "pending" },
    { url: "https://shopee.com.br/p3", name: "Item 3", status: "pending" },
    { url: "https://shopee.com.br/p4", name: "Item 4", status: "failed" },
    { url: "https://shopee.com.br/p5", name: "Item 5", status: "pending" },
  ],
  generated_at: "2026-06-18T10:00:00Z",
})

describe("findNextPendingProduct", () => {
  it("returns the first product with status 'pending'", () => {
    const next = findNextPendingProduct(sampleQueue())
    expect(next?.url).toBe("https://shopee.com.br/p2")
  })

  it("skips already published and failed items", () => {
    const next = findNextPendingProduct(sampleQueue())
    expect(next?.name).toBe("Item 2")
    expect(next?.status).toBe("pending")
  })

  it("returns null when no product is pending", () => {
    const queue: HermesQueue = {
      products: [
        { url: "https://s.co/p", name: "A", status: "published" },
        { url: "https://s.co/q", name: "B", status: "failed" },
      ],
    }
    expect(findNextPendingProduct(queue)).toBeNull()
  })

  it("returns null for an empty queue", () => {
    expect(findNextPendingProduct({ products: [] })).toBeNull()
  })

  it("returns null for a null queue input", () => {
    expect(findNextPendingProduct(null)).toBeNull()
  })

  it("returns null for malformed queue (missing products array)", () => {
    expect(findNextPendingProduct({} as HermesQueue)).toBeNull()
  })

  it("ignores items with null 'p'", () => {
    const queue = {
      products: [null, { url: "https://s.co/a", name: "A", status: "pending" }],
    } as unknown as HermesQueue
    const next = findNextPendingProduct(queue)
    expect(next?.url).toBe("https://s.co/a")
  })
})

describe("countPending", () => {
  it("counts only pending items", () => {
    expect(countPending(sampleQueue())).toBe(3)
  })

  it("returns 0 for empty queue", () => {
    expect(countPending({ products: [] })).toBe(0)
  })

  it("returns 0 for null queue", () => {
    expect(countPending(null)).toBe(0)
  })
})

describe("markPublished (immutability)", () => {
  it("returns a new queue object without mutating the input", () => {
    const original = sampleQueue()
    const originalSnapshot = JSON.stringify(original)
    const updated = markPublished(original, "https://shopee.com.br/p2", "exec-abc")
    expect(JSON.stringify(original)).toBe(originalSnapshot)
    expect(updated).not.toBe(original)
    expect(updated.products).not.toBe(original.products)
  })

  it("marks only the matching URL as published", () => {
    const updated = markPublished(sampleQueue(), "https://shopee.com.br/p2", "exec-abc")
    expect(updated.products[1].status).toBe("published")
    expect(updated.products[2].status).toBe("pending")
  })

  it("sets execution_id and published_at", () => {
    const updated = markPublished(sampleQueue(), "https://shopee.com.br/p2", "exec-xyz", "2026-06-18T12:00:00Z")
    expect(updated.products[1].execution_id).toBe("exec-xyz")
    expect(updated.products[1].published_at).toBe("2026-06-18T12:00:00Z")
  })

  it("uses ISO timestamp when one is not provided", () => {
    const updated = markPublished(sampleQueue(), "https://shopee.com.br/p2", "exec-1")
    expect(updated.products[1].published_at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
  })

  it("does not re-publish an already-published item (only toggles 'pending')", () => {
    const queue: HermesQueue = {
      products: [{ url: "https://s.co/x", name: "X", status: "published", execution_id: "old" }],
    }
    const updated = markPublished(queue, "https://s.co/x", "new-id")
    expect(updated.products[0].execution_id).toBe("old")
  })

  it("leaves non-matching URLs untouched", () => {
    const updated = markPublished(sampleQueue(), "https://shopee.com.br/nonexistent", "exec-1")
    expect(updated.products.map((p) => p.status)).toEqual([
      "published",
      "pending",
      "pending",
      "failed",
      "pending",
    ])
  })
})

describe("markFailed (immutability)", () => {
  it("marks only the matching URL as failed", () => {
    const updated = markFailed(sampleQueue(), "https://shopee.com.br/p3", "Erro 503")
    expect(updated.products[2].status).toBe("failed")
    expect(updated.products[2].execution_id).toBe("Erro 503")
  })

  it("truncates long error messages to 100 chars", () => {
    const long = "x".repeat(200)
    const updated = markFailed(sampleQueue(), "https://shopee.com.br/p3", long)
    expect(updated.products[2].execution_id?.length).toBeLessThanOrEqual(100)
  })

  it("returns a new queue without mutating original", () => {
    const original = sampleQueue()
    const snap = JSON.stringify(original)
    markFailed(original, "https://shopee.com.br/p3", "boom")
    expect(JSON.stringify(original)).toBe(snap)
  })
})

describe("isValidQueueShape", () => {
  it("returns true for object with .products array", () => {
    expect(isValidQueueShape({ products: [] })).toBe(true)
  })

  it("returns true for full queue", () => {
    expect(isValidQueueShape(sampleQueue())).toBe(true)
  })

  it("returns false for null", () => {
    expect(isValidQueueShape(null)).toBe(false)
  })

  it("returns false for undefined", () => {
    expect(isValidQueueShape(undefined)).toBe(false)
  })

  it("returns false for array", () => {
    expect(isValidQueueShape([])).toBe(false)
  })

  it("returns false for object without products", () => {
    expect(isValidQueueShape({ items: [] })).toBe(false)
  })

  it("returns false for object with products not being array", () => {
    expect(isValidQueueShape({ products: "not-an-array" })).toBe(false)
  })

  it("returns false for primitive types", () => {
    expect(isValidQueueShape(42)).toBe(false)
    expect(isValidQueueShape("queue")).toBe(false)
    expect(isValidQueueShape(true)).toBe(false)
  })
})

describe("findNextPendingProduct with scheduled_at", () => {
  const baseItem = (overrides: Partial<HermesQueueItem> = {}): HermesQueueItem => ({
    url: "https://shopee.com.br/p1",
    name: "Item 1",
    status: "pending",
    ...overrides,
  })

  it("returns product when scheduled_at is in the past", () => {
    const queue: HermesQueue = {
      products: [baseItem({ scheduled_at: "2026-06-19T10:00:00Z" })],
    }
    const now = new Date("2026-06-19T12:00:00Z")
    const next = findNextPendingProduct(queue, now)
    expect(next?.url).toBe("https://shopee.com.br/p1")
  })

  it("skips product when scheduled_at is in the future", () => {
    const queue: HermesQueue = {
      products: [baseItem({ scheduled_at: "2026-06-19T14:00:00Z" })],
    }
    const now = new Date("2026-06-19T12:00:00Z")
    const next = findNextPendingProduct(queue, now)
    expect(next).toBeNull()
  })

  it("returns product without scheduled_at (backward compat)", () => {
    const queue: HermesQueue = {
      products: [baseItem()],
    }
    const now = new Date("2026-06-19T12:00:00Z")
    const next = findNextPendingProduct(queue, now)
    expect(next?.url).toBe("https://shopee.com.br/p1")
  })

  it("skips future-scheduled item and returns one ready now", () => {
    const queue: HermesQueue = {
      products: [
        baseItem({ url: "https://s.co/future", scheduled_at: "2026-06-19T14:00:00Z" }),
        baseItem({ url: "https://s.co/ready", scheduled_at: "2026-06-19T11:00:00Z" }),
      ],
    }
    const now = new Date("2026-06-19T12:00:00Z")
    const next = findNextPendingProduct(queue, now)
    expect(next?.url).toBe("https://s.co/ready")
  })

  it("returns null when all pending items are scheduled for the future", () => {
    const queue: HermesQueue = {
      products: [
        baseItem({ scheduled_at: "2026-06-19T14:00:00Z" }),
        baseItem({ url: "https://s.co/p2", scheduled_at: "2026-06-19T15:00:00Z" }),
      ],
    }
    const now = new Date("2026-06-19T12:00:00Z")
    const next = findNextPendingProduct(queue, now)
    expect(next).toBeNull()
  })

  it("treats scheduled_at exactly at now as ready", () => {
    const queue: HermesQueue = {
      products: [baseItem({ scheduled_at: "2026-06-19T12:00:00Z" })],
    }
    const now = new Date("2026-06-19T12:00:00Z")
    const next = findNextPendingProduct(queue, now)
    expect(next?.url).toBe("https://shopee.com.br/p1")
  })

  it("works without now parameter (defaults to current time)", () => {
    const past = new Date(Date.now() - 60000).toISOString()
    const queue: HermesQueue = {
      products: [baseItem({ scheduled_at: past })],
    }
    const next = findNextPendingProduct(queue)
    expect(next?.url).toBe("https://shopee.com.br/p1")
  })
})

describe("minIntervalBlock", () => {
  const HOUR = 60 * 60 * 1000

  it("allows publishing when there is no previous publication", () => {
    expect(minIntervalBlock(null, new Date(), HOUR)).toBeNull()
  })

  it("allows publishing when the interval already elapsed", () => {
    const last = new Date("2026-11-23T10:00:00Z")
    const now = new Date("2026-11-23T11:00:01Z")
    expect(minIntervalBlock(last, now, HOUR)).toBeNull()
  })

  it("blocks publishing when less than the minimum interval elapsed", () => {
    const last = new Date("2026-11-23T10:00:00Z")
    const now = new Date("2026-11-23T10:10:00Z") // 10 min
    const block = minIntervalBlock(last, now, HOUR)
    expect(block).not.toBeNull()
    expect(block!.allowed).toBe(false)
    expect(block!.waitMs).toBe(50 * 60 * 1000)
  })

  it("allows at the exact boundary and past it", () => {
    const last = new Date("2026-11-23T10:00:00Z")
    // exatamente 1h depois = ja atingiu o intervalo minimo -> permite
    expect(minIntervalBlock(last, new Date("2026-11-23T11:00:00Z"), HOUR)).toBeNull()
    expect(minIntervalBlock(last, new Date("2026-11-23T11:00:00.001Z"), HOUR)).toBeNull()
    // 1ms antes de completar 1h -> ainda bloqueia
    expect(minIntervalBlock(last, new Date("2026-11-23T10:59:59.999Z"), HOUR)).not.toBeNull()
  })
})

