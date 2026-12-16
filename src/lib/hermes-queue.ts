// Pure helpers for the Hermes daily queue lifecycle.
// The actual consume endpoint is a thin HTTP wrapper around these that reads
// and writes JSON on disk. Extracting them here makes them unit-testable
// without filesystem or DB.

export interface HermesQueueItem {
  url: string
  name: string
  status: "pending" | "published" | "failed"
  execution_id?: string
  published_at?: string
  scheduled_at?: string
  product_id?: string
}

export interface HermesQueue {
  products: HermesQueueItem[]
  generated_at?: string
}

// Find the next product that should be executed. Stateless inspection of
// the queue — does not mutate. The caller is responsible for updating
// `status` and `execution_id` once execute returns.
//
// When `now` is provided, products whose `scheduled_at` is in the future are
// skipped. Products without `scheduled_at` are treated as immediately ready
// (backward compat with queues generated before scheduling was added).
export function findNextPendingProduct(
  queue: HermesQueue | null,
  now?: Date
): HermesQueueItem | null {
  if (!queue || !Array.isArray(queue.products)) return null
  const referenceTime = now ? now.getTime() : Date.now()
  return (
    queue.products.find((p) => {
      if (!p || p.status !== "pending") return false
      if (p.scheduled_at && new Date(p.scheduled_at).getTime() > referenceTime) return false
      return true
    }) || null
  )
}

// Count items still pending. Used by the consume endpoint to report the
// remaining backlog after a single product is dispatched.
export function countPending(queue: HermesQueue | null): number {
  if (!queue || !Array.isArray(queue.products)) return 0
  return queue.products.filter((p) => p && p.status === "pending").length
}

// Mark a product as published. Returns a new queue object (no mutation).
// If the URL isn't found in the queue, returns the input untouched — the
// caller decides whether this is an error condition.
export function markPublished(
  queue: HermesQueue,
  url: string,
  executionId: string,
  publishedAt: string = new Date().toISOString()
): HermesQueue {
  return {
    ...queue,
    products: queue.products.map((p) =>
      p.url === url && p.status === "pending"
        ? { ...p, status: "published", execution_id: executionId, published_at: publishedAt }
        : p
    ),
  }
}

// Mark a product as failed. Same immutability guarantees as markPublished.
export function markFailed(
  queue: HermesQueue,
  url: string,
  errorMessage: string
): HermesQueue {
  return {
    ...queue,
    products: queue.products.map((p) =>
      p.url === url && p.status === "pending"
        ? { ...p, status: "failed", execution_id: errorMessage.slice(0, 100) }
        : p
    ),
  }
}

// Validate the queue shape. Returns true if the object resembles a valid
// Hermes queue (has products array). Used to guard against corrupted
// daily.json files written by the Python script.
export function isValidQueueShape(value: unknown): value is HermesQueue {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  return Array.isArray(v.products)
}

// Decide whether a new automatic publication would violate the minimum
// interval since the last successful one. Pure function so it is unit-testable
// without a clock: `lastPublishedAt` and `now` are passed in by the caller.
// Returns null when publishing is allowed; otherwise the object describing the
// block (remaining ms until the interval is satisfied).
export interface MinIntervalBlock {
  allowed: false
  lastPublishedAt: string
  waitMs: number
}

export function minIntervalBlock(
  lastPublishedAt: Date | null,
  now: Date,
  minIntervalMs: number
): MinIntervalBlock | null {
  if (!lastPublishedAt) return null
  const elapsed = now.getTime() - lastPublishedAt.getTime()
  if (elapsed >= minIntervalMs) return null
  return {
    allowed: false,
    lastPublishedAt: lastPublishedAt.toISOString(),
    waitMs: minIntervalMs - elapsed,
  }
}

