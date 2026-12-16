import {
  buildPlatformRenderPlan,
  buildRecipeKey,
  describeRecipe,
  pickRoundSongKey,
  recipeFromPlan,
  resolveSongKey,
  RoundRenderCache,
} from "./round-plan"

/** Config real do WhatsApp em produção (música aleatória, sem overlay). */
const WHATSAPP_LIKE = {
  mediaStrategy: "video_first",
  convertVideo: true,
  convertExistingVideo: true,
  musicEnabled: true,
  musicFile: "random",
  musicOnlyIfNoSound: true,
  overlayImage: "",
  existingOverlayImage: "",
  videoAspect: "original",
  existingVideoAspect: "original",
  storiesEnabled: true,
}

const ROUND_SONG = "1790431808026-i749va.mp3"

function recipeKeyFor(cfg: Record<string, unknown>, platform = "whatsapp", roundSongKey: string | null = ROUND_SONG) {
  const plan = buildPlatformRenderPlan(platform, cfg, { sourceHasVideo: false, roundSongKey })
  return buildRecipeKey(recipeFromPlan(plan, "images:https://cf.shopee.com.br/file/abc"))
}

describe("pickRoundSongKey", () => {
  it("sorteia uma chave da biblioteca", () => {
    const key = pickRoundSongKey(["a.mp3", "b.mp3", "c.mp3"], () => 0.5)
    expect(key).toBe("b.mp3")
  })

  it("devolve null quando a biblioteca está vazia", () => {
    expect(pickRoundSongKey([])).toBeNull()
  })

  it("não estoura com random() = 1", () => {
    expect(pickRoundSongKey(["a.mp3", "b.mp3"], () => 1)).toBe("b.mp3")
  })
})

describe("resolveSongKey (chamada só com a música ligada)", () => {
  it("'random' → música sorteada da rodada (a mesma em todos os canais)", () => {
    expect(resolveSongKey("random", ROUND_SONG)).toBe(ROUND_SONG)
  })

  it("nada escolhido também é aleatório — comportamento que já existia", () => {
    expect(resolveSongKey("", ROUND_SONG)).toBe(ROUND_SONG)
    expect(resolveSongKey(undefined, ROUND_SONG)).toBe(ROUND_SONG)
  })

  it("arquivo escolhido à mão continua sendo respeitado", () => {
    expect(resolveSongKey("outra-faixa.mp3", ROUND_SONG)).toBe("outra-faixa.mp3")
  })

  it("'random' sem biblioteca cai no sorteio tardio (comportamento antigo)", () => {
    expect(resolveSongKey("random", null)).toBe("random")
  })
})

describe("receita de vídeo da rodada", () => {
  it("dois canais com a MESMA configuração compartilham o mesmo vídeo", () => {
    const whatsapp = recipeKeyFor(WHATSAPP_LIKE, "whatsapp")
    const telegram = recipeKeyFor({ ...WHATSAPP_LIKE }, "telegram")
    expect(telegram).toBe(whatsapp)
  })

  it("a mesma música sorteada vale para os dois canais (uma faixa por rodada)", () => {
    const whatsapp = buildPlatformRenderPlan("whatsapp", WHATSAPP_LIKE, { sourceHasVideo: false, roundSongKey: ROUND_SONG })
    const telegram = buildPlatformRenderPlan("telegram", WHATSAPP_LIKE, { sourceHasVideo: false, roundSongKey: ROUND_SONG })
    expect(whatsapp.musicKey).toBe(ROUND_SONG)
    expect(telegram.musicKey).toBe(ROUND_SONG)
  })

  it("configurações diferentes geram receitas diferentes (dois vídeos)", () => {
    const base = recipeKeyFor(WHATSAPP_LIKE)
    expect(recipeKeyFor({ ...WHATSAPP_LIKE, videoAspect: "1:1", existingVideoAspect: "1:1" })).not.toBe(base)
    expect(recipeKeyFor({ ...WHATSAPP_LIKE, overlayImage: "1-1-3.mp4", existingOverlayImage: "1-1-3.mp4" })).not.toBe(base)
    expect(recipeKeyFor({ ...WHATSAPP_LIKE, musicFile: "outra.mp3" })).not.toBe(base)
    expect(recipeKeyFor({ ...WHATSAPP_LIKE, musicOnlyIfNoSound: false })).not.toBe(base)
    expect(recipeKeyFor({ ...WHATSAPP_LIKE, mediaStrategy: "image_only", convertVideo: false })).not.toBe(base)
  })

  it("a música sorteada muda de rodada para rodada", () => {
    const rodadaA = recipeKeyFor(WHATSAPP_LIKE, "whatsapp", "faixa-a.mp3")
    const rodadaB = recipeKeyFor(WHATSAPP_LIKE, "whatsapp", "faixa-b.mp3")
    expect(rodadaA).not.toBe(rodadaB)
  })

  it("música desligada não entra na receita (canal sem música reusa o vídeo mudo)", () => {
    const semMusica = buildPlatformRenderPlan("telegram", { ...WHATSAPP_LIKE, musicEnabled: false, musicFile: "" }, { sourceHasVideo: false, roundSongKey: ROUND_SONG })
    expect(semMusica.musicKey).toBe("")
    expect(describeRecipe(recipeFromPlan(semMusica, "src"))).toContain("sem música")
  })
})

describe("plano do canal: música, overlay e corte", () => {
  it("canal com música ligada mas sem arquivo escolhido usa a faixa da rodada", () => {
    const plan = buildPlatformRenderPlan("whatsapp", { ...WHATSAPP_LIKE, musicFile: "" }, { sourceHasVideo: false, roundSongKey: ROUND_SONG })
    expect(plan.musicKey).toBe(ROUND_SONG)
  })

  it("canal com música desligada não recebe faixa nenhuma", () => {
    const plan = buildPlatformRenderPlan("whatsapp", { ...WHATSAPP_LIKE, musicEnabled: false, musicFile: "random" }, { sourceHasVideo: false, roundSongKey: ROUND_SONG })
    expect(plan.musicKey).toBe("")
    expect(plan.hasMusic).toBe(false)
  })

  it("overlay do vídeo do anúncio tem precedência quando o anúncio traz vídeo", () => {
    const cfg = { ...WHATSAPP_LIKE, overlayImage: "slideshow.mp4", existingOverlayImage: "ad.mp4" }
    const comVideo = buildPlatformRenderPlan("whatsapp", cfg, { sourceHasVideo: true, roundSongKey: ROUND_SONG })
    const semVideo = buildPlatformRenderPlan("whatsapp", cfg, { sourceHasVideo: false, roundSongKey: ROUND_SONG })
    expect(comVideo.overlayKey).toBe("ad.mp4")
    expect(semVideo.overlayKey).toBe("slideshow.mp4")
  })

  it("story do Instagram usa a música da rodada e o overlay próprio", () => {
    const plan = buildPlatformRenderPlan("instagram", {
      mediaStrategy: "video_first",
      convertVideo: true,
      convertExistingVideo: true,
      musicEnabled: true,
      musicFile: "random",
      musicOnlyIfNoSound: true,
      overlayImage: "1-1-3.mp4",
      existingOverlayImage: "1-1-3.mp4",
      storyOverlayImage: "9-16-2.mp4",
      storyMusicEnabled: true,
      storyMusicFile: "random",
      storyMusicOnlyIfNoSound: true,
      storiesEnabled: true,
    }, { sourceHasVideo: false, roundSongKey: ROUND_SONG })

    expect(plan.musicKey).toBe(ROUND_SONG)
    expect(plan.story?.musicKey).toBe(ROUND_SONG)
    expect(plan.story?.overlayKey).toBe("9-16-2.mp4")
  })

  it("canal sem story não monta plano de story", () => {
    const plan = buildPlatformRenderPlan("telegram", WHATSAPP_LIKE, { sourceHasVideo: false, roundSongKey: ROUND_SONG })
    expect(plan.story).toBeNull()
  })

  it("YouTube Shorts força vídeo 9:16", () => {
    const plan = buildPlatformRenderPlan("youtube-shorts", { mediaStrategy: "image_only" }, { sourceHasVideo: false, roundSongKey: ROUND_SONG })
    expect(plan.mediaStrategy).toBe("video_first")
    expect(plan.aspect).toBe("9:16")
    expect(plan.convertExistingVideo).toBe(true)
  })
})

describe("RoundRenderCache", () => {
  it("conta um render e os reaproveitamentos seguintes", () => {
    const cache = new RoundRenderCache()
    const key = recipeKeyFor(WHATSAPP_LIKE)
    const render = { videoUrl: "https://example.com/x.mp4", videoPath: "/tmp/final.mp4", baseVideoPath: "/tmp/base.mp4", renderedBy: "whatsapp" }
    expect(cache.peek(key)).toBeUndefined()

    cache.set(key, render)
    const hit = cache.get(key)
    expect(hit).toEqual(render)
    expect(cache.stats).toEqual({ hits: 1, renders: 1, reused: 1 })
  })
})
