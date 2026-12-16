import { clickSkipReason, PUBLISH_SETTLE_MS } from "@/lib/click-filter"

const NOW = 1_780_000_000_000
const PUBLISHED = NOW - PUBLISH_SETTLE_MS - 1000 // settled

const base = {
  isBot: false,
  ipHash: "ip-1",
  alreadyCountedSameIp: false,
  publishedAtMs: PUBLISHED,
  nowMs: NOW,
}

describe("clickSkipReason", () => {
  it("counts an ordinary click from a new IP after the settle window", () => {
    expect(clickSkipReason(base)).toBeNull()
  })

  it("skips bots before anything else", () => {
    expect(clickSkipReason({ ...base, isBot: true })).toBe("bot")
  })

  it("skips a repeat click from the same IP on the same link", () => {
    expect(clickSkipReason({ ...base, alreadyCountedSameIp: true })).toBe("duplicate")
  })

  it("skips clicks inside the settle window after publication", () => {
    expect(clickSkipReason({ ...base, publishedAtMs: NOW - PUBLISH_SETTLE_MS + 1 })).toBe("too-early")
  })

  it("counts a click exactly at the settle boundary", () => {
    expect(clickSkipReason({ ...base, publishedAtMs: NOW - PUBLISH_SETTLE_MS })).toBeNull()
  })

  it("never skips a link that has no publish record", () => {
    expect(clickSkipReason({ ...base, publishedAtMs: null })).toBeNull()
  })

  it("does not skip when the IP hash is missing (cannot attribute repeats)", () => {
    expect(
      clickSkipReason({ ...base, ipHash: null, alreadyCountedSameIp: true })
    ).toBeNull()
  })

  it("prefers 'duplicate' over 'too-early' when both apply", () => {
    expect(
      clickSkipReason({ ...base, alreadyCountedSameIp: true, publishedAtMs: NOW })
    ).toBe("duplicate")
  })
})
