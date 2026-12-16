// Decide whether a shortlink hit is a real, countable click. Pure — the route
// does the I/O and passes plain values in. Lives in lib/ (not route.ts) because
// App Router route files may only export HTTP methods, and because this is
// where the rules stay testable.

/**
 * A click is discarded while the post is still settling: automated traffic
 * (Facebook's link preview, scanners) hits the URL within seconds of
 * publication, while a human needs a minute to watch the post and tap.
 */
export const PUBLISH_SETTLE_MS = 60_000

export type ClickSkipReason = "bot" | "duplicate" | "too-early" | null

export function clickSkipReason(input: {
  isBot: boolean
  ipHash: string | null
  alreadyCountedSameIp: boolean
  /** First successful publish for this link, in ms. null = never published. */
  publishedAtMs: number | null
  nowMs: number
}): ClickSkipReason {
  if (input.isBot) return "bot"
  // No IP hash means repeats are indistinguishable — count it rather than
  // silently dropping traffic we can't attribute.
  if (input.ipHash && input.alreadyCountedSameIp) return "duplicate"
  // No publish recorded (link created outside a round): nothing to settle.
  if (input.publishedAtMs !== null && input.nowMs - input.publishedAtMs < PUBLISH_SETTLE_MS) {
    return "too-early"
  }
  return null
}
