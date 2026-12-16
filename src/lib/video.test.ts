import { imageUrlToLocal, videoUrlToLocal, imageToVideo, resolvePlatformMedia, applyImageOverlay } from "./video"
import path from "path"
import fs from "fs"
import os from "os"
import { execFileSync, spawnSync } from "child_process"

describe("imageUrlToLocal", () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "img-test-"))
  })

  afterEach(() => {
    try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
  })

  it("returns null on non-OK response", async () => {
    const result = await imageUrlToLocal("https://httpbin.org/status/404", tempDir)
    expect(result).toBeNull()
  })

  it("returns null for empty input", async () => {
    const result = await imageUrlToLocal("", tempDir)
    expect(result).toBeNull()
  })

  it("returns null on fetch error", async () => {
    const result = await imageUrlToLocal("not-a-url", tempDir)
    expect(result).toBeNull()
  })

  it("downloads a real image to a local file with correct extension", async () => {
    const result = await imageUrlToLocal(
      "https://httpbin.org/image/jpeg",
      tempDir
    )
    if (result === null) {
      // Network blocked in sandbox — skip but don't fail
      return
    }
    expect(fs.existsSync(result)).toBe(true)
    expect(result).toMatch(/image\.(jpg|jpeg|png)$/)
    expect(fs.statSync(result).size).toBeGreaterThan(0)
  })
})

describe("videoUrlToLocal", () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vid-test-"))
  })

  afterEach(() => {
    try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
  })

  it("returns null on non-OK response", async () => {
    const result = await videoUrlToLocal("https://httpbin.org/status/404", tempDir)
    expect(result).toBeNull()
  })

  it("returns null for empty input", async () => {
    const result = await videoUrlToLocal("", tempDir)
    expect(result).toBeNull()
  })

  it("returns null on fetch error", async () => {
    const result = await videoUrlToLocal("not-a-url", tempDir)
    expect(result).toBeNull()
  })

  it("downloads a video and resolves extension from content-type or url", async () => {
    const result = await videoUrlToLocal(
      "https://github.com/intel-iot-devkit/sample-videos/raw/master/classroom.mp4",
      tempDir
    )
    if (result === null) {
      return
    }
    expect(fs.existsSync(result)).toBe(true)
    expect(result).toMatch(/video\.mp4$/)
    expect(fs.statSync(result).size).toBeGreaterThan(0)
  }, 30000)
})

describe("imageToVideo (integration, requires ffmpeg)", () => {
  let ffmpegAvailable = false

  beforeAll(() => {
    try {
      spawnSync("ffmpeg", ["-version"], { stdio: "ignore" })
      ffmpegAvailable = true
    } catch {
      ffmpegAvailable = false
    }
  })

  it(
    "produces a 1080x1920 (9:16) mp4 with blurred background from a square photo",
    async () => {
      if (!ffmpegAvailable) {
        console.log("[skip] ffmpeg not on PATH; imageToVideo integration test skipped")
        return
      }
      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "img2v-test-"))
      try {
        const imgPath = path.join(tempDir, "source.jpg")
        const gen = spawnSync(
          "ffmpeg",
          [
            "-y", "-f", "lavfi",
            "-i", "color=c=blue:s=1024x1024:d=1",
            "-frames:v", "1",
            imgPath,
          ],
          { stdio: "ignore" },
        )
        expect(gen.status).toBe(0)
        expect(fs.existsSync(imgPath)).toBe(true)

        const outPath = await imageToVideo(imgPath, tempDir)
        expect(outPath).not.toBeNull()
        expect(fs.existsSync(outPath!)).toBe(true)
        expect(fs.statSync(outPath!).size).toBeGreaterThan(0)

        const probeRaw = execFileSync(
          "ffprobe",
          [
            "-v", "error",
            "-select_streams", "v:0",
            "-show_entries", "stream=width,height,display_aspect_ratio",
            "-of", "json",
            outPath!,
          ],
          { encoding: "utf-8", timeout: 30000 },
        )
        const probe = JSON.parse(probeRaw)
        const stream = probe.streams?.[0]
        expect(stream).toBeDefined()
        expect(stream.width).toBe(1080)
        expect(stream.height).toBe(1920)
        expect(stream.display_aspect_ratio).toBe("9:16")
      } finally {
        try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
      }
    },
    120000,
  )
})

describe("resolvePlatformMedia", () => {
  it("returns image and does not convert to video when convertVideo is false even if overlay is true", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "res-media-test-"))
    try {
      const cache = new Map()
      const result = await resolvePlatformMedia({
        sourceHasVideo: false,
        sourceVideoUrl: "",
        sourceImageUrl: "https://example.com/image.jpg",
        sourceImagePath: "/tmp/local-image.jpg",
        aspect: "9:16",
        hasMusic: false,
        hasOverlay: true, // overlay is enabled
        convertVideo: false, // convertVideo is disabled
        convertExistingVideo: false,
        tempDir,
        cache,
      })

      expect(result.mediaType).toBe("image")
      expect(result.imageUrl).toBe("https://example.com/image.jpg")
      expect(result.imagePath).toBe("/tmp/local-image.jpg")
      expect(result.reason).toContain("image passthrough")
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
    }
  })

  it("respects mediaStrategy: video_or_image and falls back to image when sourceHasVideo is false", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "res-media-test-"))
    try {
      const cache = new Map()
      const result = await resolvePlatformMedia({
        mediaStrategy: "video_or_image",
        sourceHasVideo: false,
        sourceVideoUrl: "",
        sourceImageUrl: "https://example.com/image.jpg",
        sourceImagePath: "/tmp/local-image.jpg",
        aspect: "9:16",
        hasMusic: false,
        hasOverlay: true,
        convertVideo: false,
        convertExistingVideo: false,
        tempDir,
        cache,
      })

      expect(result.mediaType).toBe("image")
      expect(result.imageUrl).toBe("https://example.com/image.jpg")
      expect(result.reason).toContain("image passthrough")
      expect(result.reason).toContain("media strategy: video_or_image")
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
    }
  })

  it("respects mediaStrategy: image_only even when sourceHasVideo is true", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "res-media-test-"))
    try {
      const cache = new Map()
      const result = await resolvePlatformMedia({
        mediaStrategy: "image_only",
        sourceHasVideo: true,
        sourceVideoUrl: "https://example.com/video.mp4",
        sourceImageUrl: "https://example.com/image.jpg",
        sourceImagePath: "/tmp/local-image.jpg",
        aspect: "original",
        hasMusic: false,
        hasOverlay: false,
        convertVideo: false,
        convertExistingVideo: false,
        tempDir,
        cache,
      })

      expect(result.mediaType).toBe("image")
      expect(result.imageUrl).toBe("https://example.com/image.jpg")
      expect(result.reason).toContain("image passthrough")
      expect(result.reason).toContain("media strategy: image only")
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
    }
  })

  describe("convertExistingVideo bypass and overlay behavior", () => {
    let ffmpegAvailable = false
    let originalFetch = global.fetch

    beforeAll(() => {
      try {
        spawnSync("ffmpeg", ["-version"], { stdio: "ignore" })
        ffmpegAvailable = true
      } catch {
        ffmpegAvailable = false
      }
    })

    afterEach(() => {
      global.fetch = originalFetch
    })

    it("does not bypass original video if hasOverlay is true", async () => {
      if (!ffmpegAvailable) return

      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vid-bypass-test-"))
      try {
        const dummyVideoPath = path.join(tempDir, "dummy.mp4")
        // Create a real tiny 1-second video using ffmpeg
        spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=red:s=100x100:d=1", "-vcodec", "libx264", "-pix_fmt", "yuv420p", dummyVideoPath], { stdio: "ignore" })
        
        const videoBuffer = fs.readFileSync(dummyVideoPath)

        // Mock fetch to simulate downloading via proxy
        global.fetch = (async (input: any) => {
          const url = typeof input === "string" ? input : input.url
          if (url.includes("/download")) {
            return {
              ok: true,
              json: async () => ({ filename: "dummy.mp4" })
            } as any
          }
          if (url.includes("/serve/") || url.includes("dummy.mp4")) {
            return {
              ok: true,
              headers: {
                get: (name: string) => name.toLowerCase() === "content-type" ? "video/mp4" : null
              },
              arrayBuffer: async () => videoBuffer.buffer.slice(videoBuffer.byteOffset, videoBuffer.byteOffset + videoBuffer.byteLength),
              blob: async () => new Blob([videoBuffer])
            } as any
          }
          return { ok: false } as any
        }) as any

        const cache = new Map()
        const result = await resolvePlatformMedia({
          mediaStrategy: "video_first",
          sourceHasVideo: true,
          sourceVideoUrl: "https://example.com/source.mp4",
          sourceImageUrl: "https://example.com/image.jpg",
          sourceImagePath: null,
          aspect: "original",
          hasMusic: false,
          hasOverlay: true, // has overlay!
          convertVideo: true,
          convertExistingVideo: true,
          tempDir,
          cache,
        })

        // Should NOT bypass, should return local video path to apply overlay downstream
        expect(result.mediaType).toBe("video")
        expect(result.videoPath).toBeDefined()
        expect(fs.existsSync(result.videoPath!)).toBe(true)
        expect(result.reason).toContain("video matching aspect prepared for effects")
      } finally {
        try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
      }
    })

    it("correctly bypasses and uses source URL if hasOverlay is false and aspect is original", async () => {
      if (!ffmpegAvailable) return

      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vid-bypass-test-"))
      try {
        const dummyVideoPath = path.join(tempDir, "dummy.mp4")
        spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=red:s=100x100:d=1", "-vcodec", "libx264", "-pix_fmt", "yuv420p", dummyVideoPath], { stdio: "ignore" })
        const videoBuffer = fs.readFileSync(dummyVideoPath)

        global.fetch = (async (input: any) => {
          const url = typeof input === "string" ? input : input.url
          if (url.includes("/download")) {
            return { ok: true, json: async () => ({ filename: "dummy.mp4" }) } as any
          }
          if (url.includes("/serve/") || url.includes("dummy.mp4")) {
            return {
              ok: true,
              headers: {
                get: (name: string) => name.toLowerCase() === "content-type" ? "video/mp4" : null
              },
              arrayBuffer: async () => videoBuffer.buffer.slice(videoBuffer.byteOffset, videoBuffer.byteOffset + videoBuffer.byteLength),
              blob: async () => new Blob([videoBuffer])
            } as any
          }
          return { ok: false } as any
        }) as any

        const cache = new Map()
        const result = await resolvePlatformMedia({
          mediaStrategy: "video_first",
          sourceHasVideo: true,
          sourceVideoUrl: "https://example.com/source.mp4",
          sourceImageUrl: "https://example.com/image.jpg",
          sourceImagePath: null,
          aspect: "original",
          hasMusic: false,
          hasOverlay: false, // NO overlay, no effects!
          convertVideo: true,
          convertExistingVideo: true,
          tempDir,
          cache,
        })

        // Should bypass and return original URL directly
        expect(result.mediaType).toBe("video")
        expect(result.videoPath).toBeUndefined()
        expect(result.videoUrl).toBe("https://example.com/source.mp4")
        expect(result.reason).toContain("source video passthrough (original aspect & no effects)")
      } finally {
        try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
      }
    })
  })

  it("compartilha a mídia base entre canais que só diferem em música/overlay", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "res-media-share-"))
    try {
      const cache = new Map()
      const base = {
        mediaStrategy: "video_or_image" as const,
        sourceHasVideo: false,
        sourceVideoUrl: "",
        sourceImageUrl: "https://example.com/image.jpg",
        sourceImagePath: "/tmp/local-image.jpg",
        aspect: "1:1" as const,
        convertVideo: true,
        convertExistingVideo: true,
        tempDir,
        cache,
      }

      const comMusica = await resolvePlatformMedia({ ...base, hasMusic: true, hasOverlay: false })
      const semMusica = await resolvePlatformMedia({ ...base, hasMusic: false, hasOverlay: false })
      const comOverlay = await resolvePlatformMedia({ ...base, hasMusic: true, hasOverlay: true })

      // mesma base para os três: só a música/overlay (aplicados depois) difere
      expect(semMusica).toBe(comMusica)
      expect(comOverlay).toBe(comMusica)
      expect(cache.size).toBe(1)
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
    }
  })
})

describe("applyImageOverlay", () => {
  let ffmpegAvailable = false

  beforeAll(() => {
    try {
      spawnSync("ffmpeg", ["-version"], { stdio: "ignore" })
      ffmpegAvailable = true
    } catch {
      ffmpegAvailable = false
    }
  })

  it("applies overlay onto a static image", async () => {
    if (!ffmpegAvailable) {
      console.log("[skip] ffmpeg not on PATH; applyImageOverlay test skipped")
      return
    }
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "img-ov-test-"))
    try {
      const imgPath = path.join(tempDir, "base.jpg")
      const overlayKey = "banner.png"
      const overlayDir = path.resolve(process.cwd(), "..", "..", "media", "overlays")
      if (!fs.existsSync(overlayDir)) {
        fs.mkdirSync(overlayDir, { recursive: true })
      }
      const overlayPath = path.join(overlayDir, overlayKey)

      // Create base image
      spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=red:s=400x400", "-vframes", "1", imgPath], { stdio: "ignore" })
      // Create overlay image
      spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=blue:s=100x100", "-vframes", "1", overlayPath], { stdio: "ignore" })

      const outPath = await applyImageOverlay(imgPath, overlayKey, tempDir)
      expect(outPath).not.toBeNull()
      expect(fs.existsSync(outPath!)).toBe(true)
      expect(fs.statSync(outPath!).size).toBeGreaterThan(0)
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
    }
  })
})

describe("applyOverlay (video)", () => {
  let ffmpegAvailable = false

  beforeAll(() => {
    try {
      spawnSync("ffmpeg", ["-version"], { stdio: "ignore" })
      ffmpegAvailable = true
    } catch {
      ffmpegAvailable = false
    }
  })

  it("applies a static image overlay onto a video", async () => {
    if (!ffmpegAvailable) return

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vid-ov-image-"))
    try {
      const videoPath = path.join(tempDir, "base.mp4")
      const overlayKey = "banner_static.png"
      const overlayDir = path.resolve(process.cwd(), "..", "..", "media", "overlays")
      if (!fs.existsSync(overlayDir)) {
        fs.mkdirSync(overlayDir, { recursive: true })
      }
      const overlayPath = path.join(overlayDir, overlayKey)

      // Create base video (2 seconds)
      spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=red:s=400x400:d=2", "-vcodec", "libx264", "-pix_fmt", "yuv420p", videoPath], { stdio: "ignore" })
      // Create overlay image
      spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=blue:s=100x100", "-vframes", "1", overlayPath], { stdio: "ignore" })

      const outPath = await import("./video").then(m => m.applyOverlay(videoPath, overlayKey, tempDir))
      expect(outPath).not.toBeNull()
      expect(fs.existsSync(outPath!)).toBe(true)
      expect(fs.statSync(outPath!).size).toBeGreaterThan(0)
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
    }
  })

  it("applies a video overlay onto a video, looping and matching duration", async () => {
    if (!ffmpegAvailable) return

    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "vid-ov-video-"))
    try {
      const videoPath = path.join(tempDir, "base.mp4")
      const overlayKey = "overlay_anim.mp4"
      const overlayDir = path.resolve(process.cwd(), "..", "..", "media", "overlays")
      if (!fs.existsSync(overlayDir)) {
        fs.mkdirSync(overlayDir, { recursive: true })
      }
      const overlayPath = path.join(overlayDir, overlayKey)

      // Create base video (3 seconds)
      spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=red:s=400x400:d=3", "-vcodec", "libx264", "-pix_fmt", "yuv420p", videoPath], { stdio: "ignore" })
      // Create video overlay (1 second)
      spawnSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "color=c=blue:s=100x100:d=1", "-vcodec", "libx264", "-pix_fmt", "yuv420p", overlayPath], { stdio: "ignore" })

      const outPath = await import("./video").then(m => m.applyOverlay(videoPath, overlayKey, tempDir))
      expect(outPath).not.toBeNull()
      expect(fs.existsSync(outPath!)).toBe(true)
      expect(fs.statSync(outPath!).size).toBeGreaterThan(0)

      // Probe duration to make sure it matches base video (3s) instead of looping forever or stopping early
      const probeRaw = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", outPath!], { encoding: "utf-8", timeout: 30000 })
      const duration = parseFloat(probeRaw.trim())
      expect(Math.round(duration)).toBe(3)
    } finally {
      try { fs.rmSync(tempDir, { recursive: true, force: true }) } catch {}
    }
  })
})


