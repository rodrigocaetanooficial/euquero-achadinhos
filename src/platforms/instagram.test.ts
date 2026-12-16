import instagram from "./instagram"

jest.mock("@/lib/video", () => ({
  probeVideoFromUrl: jest.fn().mockResolvedValue(null),
  downloadVideo: jest.fn().mockResolvedValue(null),
  processVideoAt: jest.fn().mockResolvedValue(null),
  createTempDir: jest.fn().mockReturnValue("/tmp/test"),
}))

describe("Instagram stories", () => {
  const baseConfig = {
    access_token: "FAKE_TOKEN",
    ig_user_id: "17841437457097933",
  }

  const baseContent = {
    title: "Console Retrô 600 Jogos",
    price: 199.9,
    affiliateLink: "https://shopee.com.br/x",
    shortUrl: "https://example.com/abc",
    imageUrl: "https://cf.shopee.com.br/img.jpg",
    hasVideo: true,
    videoUrl: "https://video.url/file.mp4",
    intro: "intro",
    beneficios: "beneficios",
    cta: "cta",
    hashtags: "#game",
  }

  let fetchMock: jest.Mock
  let originalFetch: typeof fetch

  beforeEach(() => {
    originalFetch = global.fetch
    fetchMock = jest.fn() as unknown as jest.Mock
    global.fetch = fetchMock as unknown as typeof fetch
    jest.useFakeTimers()
  })

  afterEach(() => {
    global.fetch = originalFetch
    jest.useRealTimers()
  })

  function ok(id: string) {
    return { ok: true, json: async () => ({ id }), text: async () => JSON.stringify({ id }) } as Response
  }

  function err(status: number, msg: string) {
    const body = JSON.stringify({ error: { message: msg, code: 100 } })
    return { ok: false, text: async () => body, json: async () => JSON.parse(body) } as Response
  }

  function okStatus(code: string) {
    return { ok: true, json: async () => ({ status_code: code }), text: async () => JSON.stringify({ status_code: code }) } as Response
  }

  function mockFeed() {
    fetchMock.mockResolvedValueOnce(ok("feed_c"))           // feed postContainer
    fetchMock.mockResolvedValueOnce(okStatus("FINISHED"))   // feed waitForContainer
    fetchMock.mockResolvedValueOnce(ok("feed_p"))           // feed publishContainer
  }

  function mockStoryImgOk() {
    fetchMock.mockResolvedValueOnce(ok("story_img_c"))       // story postContainer
    fetchMock.mockResolvedValueOnce(okStatus("FINISHED"))    // story waitForContainer
    fetchMock.mockResolvedValueOnce(ok("story_img_p"))       // story publishContainer
  }

  function mockStoryVidOk() {
    fetchMock.mockResolvedValueOnce(ok("story_vid_c"))
    fetchMock.mockResolvedValueOnce(okStatus("FINISHED"))
    fetchMock.mockResolvedValueOnce(ok("story_vid_p"))
  }

  async function run(content?: typeof baseContent, config?: Record<string, string>) {
    const promise = instagram.publish(content || baseContent, config || { ...baseConfig })
    await jest.advanceTimersByTimeAsync(120000)
    return await promise
  }

  it("posts feed as REELS + story with video_url, then image_url fallback if video fails", async () => {
    mockFeed()
    // Story with video fails
    fetchMock.mockResolvedValueOnce(err(400, "Invalid Parameter"))
    // Story with image succeeds
    mockStoryImgOk()

    const result = await run()

    expect(result.success).toBe(true)
    // 3 feed + 1 story-video (fail) + 3 story-image = 7
    expect(fetchMock).toHaveBeenCalledTimes(7)

    // Feed uses video_url + REELS
    const feedForm = fetchMock.mock.calls[0][1].body as FormData
    expect(feedForm.get("media_type")).toBe("REELS")
    expect(feedForm.get("video_url")).toBeTruthy()

    // Story first attempt: video_url + STORIES
    const storyVideoForm = fetchMock.mock.calls[3][1].body as FormData
    expect(storyVideoForm.get("media_type")).toBe("STORIES")
    expect(storyVideoForm.get("video_url")).toBeTruthy()

    // Story fallback: image_url + STORIES
    const storyImageForm = fetchMock.mock.calls[4][1].body as FormData
    expect(storyImageForm.get("media_type")).toBe("STORIES")
    expect(storyImageForm.get("image_url")).toBeTruthy()
    expect(storyImageForm.get("video_url")).toBeNull()
  })

  it("posts story with video_url when it succeeds", async () => {
    mockFeed()
    mockStoryVidOk()

    const result = await run()

    expect(result.success).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(6)

    const storyForm = fetchMock.mock.calls[3][1].body as FormData
    expect(storyForm.get("media_type")).toBe("STORIES")
    expect(storyForm.get("video_url")).toBe(baseContent.videoUrl)
  })

  it("skips stories when disabled", async () => {
    mockFeed()

    const result = await run(baseContent, { ...baseConfig, storiesEnabled: "false" })

    expect(result.success).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("returns success when feed posts but story completely fails", async () => {
    mockFeed()
    // Story video fails, image fallback also fails
    fetchMock.mockResolvedValueOnce(err(400, "Invalid Parameter"))
    fetchMock.mockResolvedValueOnce(err(400, "Invalid Parameter"))

    const result = await run()

    expect(result.success).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })

  it("returns failure when feed fails", async () => {
    fetchMock.mockResolvedValueOnce(err(400, "feed failed"))

    const result = await run()

    expect(result.success).toBe(false)
    expect(result.errorMessage).toContain("feed failed")
  })

  it("uses image_url for stories when content has no video", async () => {
    mockFeed()
    // Story (image only, no video)
    fetchMock.mockResolvedValueOnce(ok("story_c"))
    fetchMock.mockResolvedValueOnce(okStatus("FINISHED"))
    fetchMock.mockResolvedValueOnce(ok("story_p"))

    const imageContent = { ...baseContent, hasVideo: false, videoUrl: "" }
    const result = await run(imageContent)

    expect(result.success).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(6)
    const storyForm = fetchMock.mock.calls[3][1].body as FormData
    expect(storyForm.get("media_type")).toBe("STORIES")
    expect(storyForm.get("image_url")).toBeTruthy()
  })
})
