import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { executeSchema } from "@/lib/schemas"
import { ZodError } from "zod"
import { getAllPlatforms } from "@/platforms"
import { fetchProduct } from "@/lib/shopee"
import { generateCopy, fallbackCopy, type CopyResult } from "@/lib/llm"
import {
  describeCopyProblem,
  describeProductProblem,
  REGENERATE_COPY_INSTRUCTION,
} from "@/lib/publish-guard"
import fs from "fs"
import {
  extractVideo,
  imageUrlToLocal,
  createTempDir,
  cleanupDir,
  resolvePlatformMedia,
  mergeAudio,
  checkVideoHasAudio,
  applyOverlay,
  applyImageOverlay,
  imageToVideoAt,
  serveLocalVideo,
  processVideoAt,
  type PlatformMedia,
} from "@/lib/video"
import { fetchProductImages } from "@/lib/shopee"
import { ensureShortLink } from "@/lib/shortlink"
import { resolveMusicPath } from "@/lib/music"
import { setupCommentAutomation } from "@/lib/sendpulse"
import {
  buildPlatformRenderPlan,
  buildRecipeKey,
  describeRecipe,
  pickRoundSongKey,
  recipeFromPlan,
  RoundRenderCache,
} from "@/lib/round-plan"

async function logError(level: string, message: string, source: string | null, details: string | null, executionId?: string) {
  try {
    await prisma.error.create({
      data: { level, message, source, details, executionId: executionId || null },
    })
  } catch {}
}

// On server startup, mark any executions stuck in "running" for more than 10 minutes as failed.
// This handles crashes and hanging API calls that left executions in a zombie state.
;(async () => {
  try {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000)
    const stuckExecutions = await prisma.execution.findMany({
      where: { status: "running", createdAt: { lt: tenMinutesAgo } },
      select: { id: true },
    })
    for (const ex of stuckExecutions) {
      await prisma.execution.update({
        where: { id: ex.id },
        data: { status: "failed", finishedAt: new Date() },
      })
      await prisma.executionResult.updateMany({
        where: { executionId: ex.id, status: "running" },
        data: { status: "failed", errorMessage: "Execução interrompida (timeout ou reinício do servidor)" },
      })
      await prisma.error.create({
        data: {
          level: "warning",
          message: "Execução finalizada automaticamente após ficar presa em 'running'",
          source: "system",
          executionId: ex.id,
        },
      })
    }
    if (stuckExecutions.length > 0) {
      console.log(`[startup] cleaned up ${stuckExecutions.length} stuck execution(s)`)
    }
  } catch {}
})()

export async function POST(request: Request) {
  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: "Body inválido: esperado JSON" }, { status: 400 })
  }

  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  let input
  try { input = executeSchema.parse(body) } catch (e) {
    if (e instanceof ZodError) return NextResponse.json({ error: "Validação falhou", details: e.issues }, { status: 400 })
    throw e
  }

  const userPlatforms = await prisma.userPlatform.findMany({ where: { userId: user.id, enabled: true } })
  if (userPlatforms.length === 0) return NextResponse.json({ error: "Nenhuma plataforma habilitada. Configure ao menos uma plataforma em Configurações." }, { status: 400 })

  let platformsToUse = input.platforms
    ? userPlatforms.filter((p) => input.platforms!.includes(p.platform))
    : userPlatforms
  if (platformsToUse.length === 0) return NextResponse.json({ error: "Nenhuma plataforma selecionada" }, { status: 400 })

  // Opções do TikTok escolhidas na tela de confirmação: entram como campos da
  // configuração só desta execução, sem tocar na credencial gravada.
  if (input.tiktok) {
    const t = input.tiktok
    platformsToUse = platformsToUse.map((up) => {
      if (up.platform !== "tiktok") return up
      let cfg: Record<string, unknown> = {}
      try { cfg = JSON.parse(up.config || "{}") } catch {}
      const fields: Record<string, string> = { ...((cfg.fields || {}) as Record<string, string>) }
      if (t.privacy_level) fields.privacy_level = t.privacy_level
      for (const key of ["disable_comment", "disable_duet", "disable_stitch", "brand_content", "brand_organic"] as const) {
        if (t[key] !== undefined) fields[key] = String(t[key])
      }
      return { ...up, config: JSON.stringify({ ...cfg, fields }) }
    })
  }

  const source = input.source || (request.headers.get("authorization") ? "api" : "manual")

  const execution = await prisma.execution.create({
    data: {
      userId: user.id,
      url: input.url,
      status: "running",
      source,
      totalPlatforms: platformsToUse.length,
      successfulPlatforms: 0,
    },
  })

  await prisma.executionResult.createMany({
    data: platformsToUse.map((up) => ({
      executionId: execution.id,
      platform: up.platform,
      status: "running",
    })),
  })

  processExecution(
    execution.id,
    input.url,
    platformsToUse,
    user.id,
  ).catch(async (e) => {
    console.error("[processExecution fatal]", e)
    try {
      await prisma.execution.update({
        where: { id: execution.id },
        data: { status: "failed", finishedAt: new Date() },
      })
    } catch {}
    try {
      await prisma.error.create({
        data: {
          level: "critical",
          message: `Falha interna: ${(e as Error).message}`,
          source: "system",
          executionId: execution.id,
        },
      })
    } catch {}
  })

  return NextResponse.json({ id: execution.id, status: "running" }, { status: 202 })
}

async function processExecution(
  executionId: string,
  url: string,
  platformsToUse: Array<{ platform: string; config: string }>,
  userId: string,
) {
  const allPlatforms = getAllPlatforms()
  try {
    return await runExecution(executionId, url, platformsToUse, allPlatforms, userId)
  } catch (e) {
    console.error("[runExecution fatal]", e)
    try {
      await prisma.execution.update({
        where: { id: executionId },
        data: { status: "failed", finishedAt: new Date() },
      })
    } catch {}
    try {
      await prisma.error.create({
        data: {
          level: "critical",
          message: `Falha interna na execução: ${(e as Error).message}`,
          source: "system",
          executionId,
        },
      })
    } catch {}
  }
}

async function runExecution(
  executionId: string,
  url: string,
  platformsToUse: Array<{ platform: string; config: string }>,
  allPlatforms: ReturnType<typeof getAllPlatforms>,
  userId: string,
) {
  let shopeeAppId = ""
  let shopeeSecret = ""
  try {
    const generalConfig = await prisma.systemConfig.findUnique({ where: { key: "general" } })
    if (generalConfig) {
      const parsed = JSON.parse(generalConfig.value)
      shopeeAppId = parsed.shopeeAppId || ""
      shopeeSecret = parsed.shopeeSecret || ""
    }
  } catch {}

  if (!shopeeAppId || !shopeeSecret) {
    await logError("warning", "Shopee API não configurada — Configure App ID e Secret em Configurações > Geral", "shopee", null, executionId)
  }

  let product = null
  try {
    product = await fetchProduct(url, shopeeAppId, shopeeSecret)
  } catch (e) {
    await logError("error", "Erro ao buscar produto na Shopee API", "shopee", (e as Error).message, executionId)
  }

  const productName = product?.productName || null
  const productImage = product?.imageUrl || (product?.images && product.images.length > 0 ? product.images[0] : null)
  const affiliateLink = product?.shortLink || product?.offerLink || url

  let videoInfo = { hasVideo: false, videoUrl: "" }
  try {
    videoInfo = await extractVideo(url)
  } catch {
    await logError("warning", "Falha ao verificar vídeo do produto", "video", null, executionId)
  }

  // Fallback: use video URL from Shopee API if proxy extraction failed
  if (!videoInfo.hasVideo && product?.videoUrl) {
    videoInfo = { hasVideo: true, videoUrl: product.videoUrl }
    await logError("info", "Vídeo detectado via API Shopee (proxy indisponível)", "video", null, executionId)
  }

  const tempDir = createTempDir()
  const rawImageUrl = product?.imageUrl || (product?.images && product.images.length > 0 ? product.images[0] : null)
  const productImageUrl = rawImageUrl || ""

  let localImagePath: string | null = null
  const localImagePaths: string[] = []
  const hasImage = !!(productImageUrl || rawImageUrl)
  if (hasImage) {
    try {
      localImagePath = await imageUrlToLocal(rawImageUrl || productImageUrl || null, tempDir)
      if (localImagePath) localImagePaths.push(localImagePath)
    } catch (e) {
      await logError("warning", `Falha ao baixar imagem do produto: ${(e as Error).message}`, "video", null, executionId)
    }
  }

  const COPY_TIMEOUT_MS = 90_000 // 90s for LLM calls
  const PUBLISH_TIMEOUT_MS = 180_000 // 3min per platform publish
  const SENDPULSE_TIMEOUT_MS = 30_000 // 30s para criar gatilho+fluxo do comentário

  function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout após ${ms / 1000}s: ${label}`)), ms)
      ),
    ])
  }

  // ---- Verificador pré-publicação -------------------------------------------
  // O pipeline antigo seguia com "Produto Shopee" e `price || 0` quando a API
  // não devolvia o produto, e publicava descrição genérica com R$ 0,00. Sem
  // produto real não existe preço correto: aborta antes de publicar em vez de
  // inventar um anúncio.
  const productProblem = describeProductProblem(product)
  if (productProblem) {
    await logError("error", `Publicação bloqueada pelo verificador: ${productProblem}`, "shopee", url, executionId)
    await prisma.executionResult.updateMany({
      where: { executionId },
      data: { status: "skipped", errorMessage: `Verificador bloqueou: ${productProblem}` },
    })
    await prisma.execution.update({
      where: { id: executionId },
      data: { status: "failed", successfulPlatforms: 0, finishedAt: new Date() },
    })
    cleanupDir(tempDir)
    return
  }

  let copyResult: CopyResult | null = null
  try {
    const copyTitle = product?.productName || "Produto Shopee"
    const copyPrice = product?.price || 0
    const copyLink = affiliateLink
    copyResult = await withTimeout(
      generateCopy(copyTitle, copyPrice, copyLink),
      COPY_TIMEOUT_MS,
      "generateCopy base"
    )
  } catch (e) {
    await logError("warning", "Falha ao gerar copy via LLM, usando fallback", "llm", (e as Error).message, executionId)
  }

  // Descrição genérica/vazia ou anunciando R$ 0,00 é regenerada uma vez com
  // instrução explícita; se continuar ruim, cai no fallback determinístico
  // (que usa nome e preço reais).
  const copyProblem = describeCopyProblem(copyResult, product?.productName || "", product?.price || 0)
  if (copyProblem) {
    await logError("warning", `Descrição reprovada pelo verificador (${copyProblem}) — regenerando`, "llm", null, executionId)
    try {
      const retry = await withTimeout(
        generateCopy(product?.productName || "", product?.price || 0, affiliateLink, REGENERATE_COPY_INSTRUCTION),
        COPY_TIMEOUT_MS,
        "generateCopy regeneração"
      )
      if (retry && !describeCopyProblem(retry, product?.productName || "", product?.price || 0)) {
        copyResult = retry
      }
    } catch (e) {
      await logError("warning", "Regeneração da descrição falhou", "llm", (e as Error).message, executionId)
    }
    if (describeCopyProblem(copyResult, product?.productName || "", product?.price || 0)) {
      copyResult = fallbackCopy(product?.productName || "Produto Shopee", product?.price || 0)
    }
  }
  // Daqui pra baixo a descrição é sempre concreta: o verificador acima cobre
  // também o caso de nenhum provedor responder.
  if (!copyResult) copyResult = fallbackCopy(product?.productName || "Produto Shopee", product?.price || 0)

  // Pre-create the shortlink so example.com URL is available in the caption sent to each platform.
  // If all platforms fail, the link is rolled back (deleted) below to preserve the
  // "no orphan shortlink on publication failure" property.
  let shortUrl = ""
  let linkId: string | null = null
  try {
    const link = await ensureShortLink(userId, affiliateLink, productName)
    shortUrl = link.shortUrl
    linkId = link.id
  } catch (e) {
    await logError("warning", "Falha ao gerar shortlink pré-publicação — caption usará link de afiliado da Shopee, analytics não terão tracking deste link", "links", (e as Error).message, executionId)
  }

  const baseContent = {
    title: product?.productName || "Produto Shopee",
    price: product?.price || 0,
    affiliateLink,
    shortUrl,
    imageUrl: productImageUrl,
    intro: copyResult.intro,
    beneficios: copyResult.beneficios,
    cta: copyResult.cta,
    hashtags: copyResult.hashtags,
  }

  await prisma.execution.update({
    where: { id: executionId },
    data: { productName, productImage, linkId },
  })

  let successCount = 0
  const mediaCache = new Map<string, PlatformMedia>()
  const finalStoryCache = new Map<string, string>()
  const videoCache = new RoundRenderCache()
  const audioProbeCache = new Map<string, boolean>()

  async function baseVideoHasAudio(videoPath: string): Promise<boolean> {
    if (!audioProbeCache.has(videoPath)) audioProbeCache.set(videoPath, await checkVideoHasAudio(videoPath))
    return audioProbeCache.get(videoPath)!
  }

  // ---- Plano da rodada -------------------------------------------------------
  // UMA música sorteada por rodada: todo canal (e o story do Instagram) que
  // estiver em "aleatória" toca a MESMA faixa, para quem vê o produto em dois
  // canais não ouvir músicas diferentes do mesmo post.
  let roundSongKey: string | null = null
  let roundSongName = ""
  try {
    const allMusicAssets = await prisma.mediaAsset.findMany({
      where: { type: "music" },
      orderBy: { createdAt: "desc" },
      select: { storageKey: true, name: true },
    })
    roundSongKey = pickRoundSongKey(allMusicAssets.map((a) => a.storageKey))
    roundSongName = allMusicAssets.find((a) => a.storageKey === roundSongKey)?.name || roundSongKey || ""
    if (roundSongKey) {
      await logError("info", `Rodada: música sorteada = ${roundSongName} (mesma faixa em todos os canais com "aleatória")`, "video", null, executionId)
    } else {
      await logError("info", "Rodada: biblioteca de músicas vazia — nenhum canal receberá música", "video", null, executionId)
    }
  } catch (e) {
    console.error("Failed to pre-resolve random music:", e)
  }

  // Galeria do anúncio: baixada UMA vez por rodada (antes era baixada de novo
  // para cada canal que gera vídeo a partir das imagens).
  let roundGalleryPaths: string[] = []
  let galleryLoaded = false
  async function ensureRoundGallery(): Promise<void> {
    if (galleryLoaded) return
    galleryLoaded = true
    try {
      const extraImagesResult = await fetchProductImages(url)
      const extraImages = extraImagesResult.images
      if (extraImages.length === 0) return
      const paths: string[] = []
      for (const imgUrl of extraImages) {
        const localPath = await imageUrlToLocal(imgUrl, tempDir).catch(() => null)
        if (localPath) paths.push(localPath)
      }
      if (paths.length > 0) {
        roundGalleryPaths = paths
        await logError("info", `Imagens Shopee da rodada: ${paths.length} de ${extraImages.length} baixadas`, "video", null, executionId)
      }
    } catch {}
  }

  const roundSourceId = videoInfo.hasVideo ? `advideo:${videoInfo.videoUrl}` : `images:${productImageUrl}`

  for (const up of platformsToUse) {
    const resultStart = Date.now()
    const platform = allPlatforms.find((p) => p.id === up.platform)
    if (!platform) {
      await prisma.executionResult.updateMany({
        where: { executionId, platform: up.platform },
        data: { status: "skipped", errorMessage: "Plataforma não encontrada" },
      })
      continue
    }

    let parsedCfg: Record<string, unknown> = {}
    try { parsedCfg = JSON.parse(up.config || "{}") } catch {}
    const platformCfg = (parsedCfg.fields || {}) as Record<string, string>

    const requiredFields = platform.configFields.filter((f) => f.required)
    const missingFields = requiredFields.filter((f) => !platformCfg[f.key])
    if (missingFields.length > 0) {
      const msg = `Campos obrigatórios não preenchidos: ${missingFields.map((f) => f.label).join(", ")}`
      await prisma.executionResult.updateMany({
        where: { executionId, platform: up.platform },
        data: { status: "skipped", errorMessage: msg },
      })
      await logError("warning", `${platform.name}: ${msg}`, up.platform, null, executionId)
      continue
    }

    const plan = buildPlatformRenderPlan(up.platform, parsedCfg, {
      sourceHasVideo: videoInfo.hasVideo,
      roundSongKey,
    })
    const platformCustomPrompt = (parsedCfg.customPrompt as string) || ""

    // Receita do vídeo final deste canal: canais com a mesma receita (mesma
    // mídia de origem, mesmo corte, mesmo overlay e mesma música) compartilham
    // UM único arquivo renderizado.
    const recipe = recipeFromPlan(plan, roundSourceId)
    const recipeKey = buildRecipeKey(recipe)
    const needsStory = plan.story?.enabled === true
    const expectsVideo = plan.mediaStrategy === "video_first" || (videoInfo.hasVideo && plan.convertExistingVideo)
    const peeked = expectsVideo ? videoCache.peek(recipeKey) : undefined
    const cachedRender = peeked && (!needsStory || peeked.baseVideoPath) ? videoCache.get(recipeKey) : undefined

    let platformMedia: PlatformMedia
    let baseMediaPath = ""
    if (cachedRender) {
      platformMedia = {
        mediaType: "video",
        videoUrl: cachedRender.videoUrl,
        videoPath: cachedRender.videoPath || undefined,
        reason: `reused render from ${cachedRender.renderedBy}`,
      }
      baseMediaPath = cachedRender.baseVideoPath
      await logError("info", `${platform.name}: vídeo reaproveitado de ${cachedRender.renderedBy} — mesma receita (${describeRecipe(recipe)})`, up.platform, null, executionId)
    } else {
      // Mídia base da rodada (a galeria é baixada uma única vez por execução)
      if (plan.convertVideo) await ensureRoundGallery()
      const baseImagePaths = plan.convertVideo && roundGalleryPaths.length > 0
        ? roundGalleryPaths
        : localImagePaths

      try {
        const resolved = await resolvePlatformMedia({
          mediaStrategy: plan.mediaStrategy,
          sourceHasVideo: videoInfo.hasVideo,
          sourceVideoUrl: videoInfo.videoUrl,
          sourceImageUrl: productImageUrl || product?.imageUrl || null,
          sourceImagePath: baseImagePaths[0] || localImagePath,
          sourceImagePaths: baseImagePaths.length > 1 ? baseImagePaths : undefined,
          sourceImageUrls: product?.images?.length ? product.images : undefined,
          productName: product?.productName || undefined,
          productPrice: product?.price || 0,
          aspect: plan.aspect,
          hasMusic: plan.hasMusic,
          hasOverlay: plan.hasOverlay,
          convertVideo: plan.convertVideo,
          convertExistingVideo: plan.convertExistingVideo,
          tempDir,
          cache: mediaCache,
        })
        platformMedia = { ...resolved } // Clone resolved media to prevent mutating the shared cache object
      } catch (e) {
        platformMedia = { mediaType: "image", imageUrl: productImageUrl || undefined, reason: `media resolve failed: ${(e as Error).message}` }
      }

      if (up.platform === "youtube-shorts" && platformMedia.mediaType !== "video") {
        await logError("info", `YouTube Shorts exige vídeo. Convertendo imagem para vídeo 9:16 de fallback.`, up.platform, null, executionId)
        const imgPath = platformMedia.imagePath || (platformMedia.imageUrl ? await imageUrlToLocal(platformMedia.imageUrl, tempDir).catch(() => null) : null)
        if (imgPath) {
          try {
            const generatedPath = await imageToVideoAt(imgPath, tempDir, "9:16")
            if (generatedPath) {
              const publicUrl = serveLocalVideo(generatedPath) || ""
              platformMedia = {
                mediaType: "video",
                videoUrl: publicUrl,
                videoPath: generatedPath,
                reason: "YouTube Shorts forced image-to-video fallback",
              }
            }
          } catch (e) {
            await logError("error", `Falha ao converter imagem para vídeo no YouTube Shorts: ${(e as Error).message}`, up.platform, null, executionId)
          }
        }
      }

      if (platformMedia.mediaType === "video" && platformMedia.videoPath) baseMediaPath = platformMedia.videoPath
    }

    if (plan.aspect !== "original" || plan.hasMusic || plan.hasOverlay) {
      await logError("info", `${platform.name}: media=${platformMedia.mediaType} (${platformMedia.reason})`, up.platform, null, executionId)
    }

    // Música do feed: a faixa já veio resolvida no plano da rodada.
    let wantMusic = plan.hasMusic && !!plan.musicKey

    // Prepare story video for Instagram (always video, with separate story overlay)
    // Must run BEFORE feed overlay so story uses pre-overlay media
    let storyVideoUrl = ""
    if (plan.story?.enabled) {
      const storyOverlayKey = plan.story.overlayKey
      const storyMusicKey = plan.story.musicKey
      const storySourceVideoPath = cachedRender
        ? cachedRender.baseVideoPath
        : (platformMedia.mediaType === "video" ? platformMedia.videoPath || "" : "")

      const baseMediaKey = storySourceVideoPath || platformMedia.imagePath || platformMedia.imageUrl || "none"
      const storyCacheKey = `${baseMediaKey}|music:${storyMusicKey || "none"}|overlay:${storyOverlayKey || "none"}`

      if (finalStoryCache.has(storyCacheKey)) {
        storyVideoUrl = finalStoryCache.get(storyCacheKey)!
        await logError("info", `${platform.name}: story video reused from cache`, up.platform, null, executionId)
      } else {
        try {
          let storyBasePath: string | null = null
          if (storySourceVideoPath) {
            // Instagram Stories video must always be in 9:16 aspect ratio
            const processedPath = await processVideoAt(storySourceVideoPath, tempDir, "9:16")
            storyBasePath = processedPath || storySourceVideoPath
          } else {
            const imgPath = platformMedia.imagePath || (platformMedia.imageUrl ? await imageUrlToLocal(platformMedia.imageUrl, tempDir).catch(() => null) : null)
            if (imgPath) {
              storyBasePath = await imageToVideoAt(imgPath, tempDir, "9:16")
              if (storyBasePath) {
                await logError("info", `${platform.name}: story video created from image`, up.platform, null, executionId)
              }
            }
          }
          if (storyBasePath) {
            // Merge story-specific music if enabled and provided
            let wantStoryMusic = !!storyMusicKey
            if (wantStoryMusic && plan.story.musicOnlyIfNoSound) {
              const storyHasAudio = await baseVideoHasAudio(storyBasePath)
              if (storyHasAudio) {
                await logError("info", `${platform.name}: skipping story music (video has audio)`, up.platform, null, executionId)
                wantStoryMusic = false
              }
            }
            if (wantStoryMusic) {
              try {
                const audioPath = await resolveMusicPath(storyMusicKey)
                if (audioPath) {
                  const merged = await mergeAudio(storyBasePath, audioPath, tempDir)
                  if (merged) {
                    storyBasePath = merged
                    await logError("info", `${platform.name}: story music merged (${roundSongName || storyMusicKey})`, up.platform, null, executionId)
                  }
                }
              } catch (e) {
                await logError("warning", `${platform.name}: story music merge failed: ${(e as Error).message}`, up.platform, null, executionId)
              }
            }

            if (storyOverlayKey) {
              const overlayed = await applyOverlay(storyBasePath, storyOverlayKey, tempDir)
              if (overlayed) storyBasePath = overlayed
            }
            storyVideoUrl = serveLocalVideo(storyBasePath) || ""
            if (storyVideoUrl) {
              finalStoryCache.set(storyCacheKey, storyVideoUrl)
              await logError("info", `${platform.name}: story video prepared`, up.platform, null, executionId)
            }
          }
        } catch (e) {
          await logError("warning", `${platform.name}: story video preparation failed: ${(e as Error).message}`, up.platform, null, executionId)
        }
      }
    }

    // Aplica música e overlay no vídeo do feed (o canal que reaproveitou a
    // receita de outro não roda FFmpeg nenhuma vez).
    if (!cachedRender) {
      // 1. Merge music
      if (wantMusic && platformMedia.mediaType === "video" && platformMedia.videoPath) {
        if (plan.musicOnlyIfNoSound && await baseVideoHasAudio(platformMedia.videoPath)) {
          await logError("info", `${platform.name}: skipping music (video has audio)`, up.platform, null, executionId)
          wantMusic = false
        }
      } else if (wantMusic) {
        await logError("info", `${platform.name}: música configurada, mas a mídia é ${platformMedia.mediaType} — nenhuma faixa aplicada`, up.platform, null, executionId)
      }

      if (wantMusic && platformMedia.mediaType === "video" && platformMedia.videoPath) {
        try {
          const audioPath = await resolveMusicPath(plan.musicKey)
          if (audioPath) {
            const merged = await mergeAudio(platformMedia.videoPath, audioPath, tempDir)
            if (merged) {
              const publicUrl = (await import("@/lib/video")).serveLocalVideo(merged) || ""
              platformMedia.videoUrl = publicUrl
              platformMedia.videoPath = merged
              await logError("info", `${platform.name}: music merged (${roundSongName || plan.musicKey})`, up.platform, null, executionId)
            }
          }
        } catch (e) {
          await logError("warning", `${platform.name}: music merge failed: ${(e as Error).message}`, up.platform, null, executionId)
        }
      }

      // 2. Apply overlay to video
      if (plan.overlayKey && platformMedia.mediaType === "video" && platformMedia.videoPath) {
        try {
          const overlayed = await applyOverlay(platformMedia.videoPath, plan.overlayKey, tempDir)
          if (overlayed) {
            const publicUrl = (await import("@/lib/video")).serveLocalVideo(overlayed) || ""
            platformMedia.videoUrl = publicUrl
            platformMedia.videoPath = overlayed
            await logError("info", `${platform.name}: overlay applied`, up.platform, null, executionId)
          } else {
            await logError("warning", `${platform.name}: overlay skipped (applyOverlay returned null, check file or FFmpeg log)`, up.platform, null, executionId)
          }
        } catch (e) {
          await logError("warning", `${platform.name}: overlay failed: ${(e as Error).message}`, up.platform, null, executionId)
        }
      }

      // Guarda o vídeo pronto desta receita para os próximos canais da rodada
      if (platformMedia.mediaType === "video" && platformMedia.videoUrl) {
        videoCache.set(recipeKey, {
          videoUrl: platformMedia.videoUrl,
          videoPath: platformMedia.videoPath || "",
          baseVideoPath: baseMediaPath,
          renderedBy: up.platform,
        })
      }
    }

    // Apply overlay to static image (uses a separate overlay from video)
    const imageOverlayKey = (parsedCfg.imageOverlayImage as string) || ""
    if (imageOverlayKey && platformMedia.mediaType === "image") {
      const currentImagePath = platformMedia.imagePath || (platformMedia.imageUrl ? await imageUrlToLocal(platformMedia.imageUrl, tempDir).catch(() => null) : null)
      if (currentImagePath) {
        try {
          const overlayed = await applyImageOverlay(currentImagePath, imageOverlayKey, tempDir)
          if (overlayed) {
            const publicUrl = (await import("@/lib/video")).serveLocalVideo(overlayed) || ""
            platformMedia.imageUrl = publicUrl
            platformMedia.imagePath = overlayed
            await logError("info", `${platform.name}: image overlay applied`, up.platform, null, executionId)
          }
        } catch (e) {
          await logError("warning", `${platform.name}: image overlay failed: ${(e as Error).message}`, up.platform, null, executionId)
        }
      }
    }

    // Platform-specific copy when customPrompt is set
    let platformCopy = copyResult
    if (platformCustomPrompt && productName) {
      try {
        const customCopy = await withTimeout(
          generateCopy(productName, product?.price || 0, affiliateLink, platformCustomPrompt),
          COPY_TIMEOUT_MS,
          `generateCopy ${up.platform}`
        )
        // O prompt do canal também passa pelo verificador: um customPrompt mal
        // escrito não pode voltar a publicar descrição genérica/R$ 0,00.
        if (customCopy && !describeCopyProblem(customCopy, productName, product?.price || 0)) {
          platformCopy = customCopy
        } else if (customCopy) {
          await logError("warning", `${platform.name}: copy personalizado reprovado pelo verificador, usando copy base`, up.platform, null, executionId)
        }
      } catch (e) {
        await logError("warning", `${platform.name}: timeout/falha no copy personalizado, usando copy base`, up.platform, (e as Error).message, executionId)
      }
    }

    const hasVideo = platformMedia.mediaType === "video" && !!platformMedia.videoUrl
    const content = {
      ...baseContent,
      intro: platformCopy.intro,
      beneficios: platformCopy.beneficios,
      cta: platformCopy.cta,
      hashtags: platformCopy.hashtags,
      hasVideo,
      videoUrl: hasVideo ? (platformMedia.videoUrl || "") : "",
      imageUrl: hasVideo ? "" : (platformMedia.imageUrl || productImageUrl || ""),
      storyVideoUrl,
    }

    try {
      const result = await withTimeout(
        platform.publish(content, platformCfg),
        PUBLISH_TIMEOUT_MS,
        `${platform.name} publish`
      )
      const duration = Date.now() - resultStart
      await prisma.executionResult.updateMany({
        where: { executionId, platform: up.platform },
        data: {
          status: result.success ? "success" : "failed",
          errorMessage: result.errorMessage,
          publishedUrl: result.postId,
          duration,
        },
      })
      if (result.success) {
        successCount++
        // Post novo precisa do próprio gatilho+fluxo na SendPulse (o link do
        // produto fica dentro do fluxo). Falha aqui não derruba a publicação.
        if (up.platform === "instagram" && result.postId) {
          try {
            await withTimeout(
              setupCommentAutomation({ mediaId: result.postId, link: shortUrl, label: productName }),
              SENDPULSE_TIMEOUT_MS,
              "setupCommentAutomation"
            )
          } catch (e) {
            await logError("warning", "SendPulse: automação de comentário não criada para este post", "instagram", (e as Error).message, executionId)
          }
        }
      } else {
        await logError("error", `${platform.name}: ${result.errorMessage || "Falha na publicação"}`, up.platform, null, executionId)
      }
    } catch (err) {
      const duration = Date.now() - resultStart
      const errMsg = err instanceof Error ? err.message : "Erro desconhecido"
      await prisma.executionResult.updateMany({
        where: { executionId, platform: up.platform },
        data: { status: "failed", errorMessage: errMsg, duration },
      })
      await logError("error", `${platform.name}: ${errMsg}`, up.platform, err instanceof Error ? (err.stack?.slice(0, 500) ?? null) : null, executionId)
    }
  }

  const finalStatus = successCount === platformsToUse.length ? "success" : successCount === 0 ? "failed" : "partial"

  // Placar do controle inteligente da rodada: quantos vídeos foram realmente
  // renderizados e quantos canais apenas reaproveitaram a receita de outro.
  if (platformsToUse.length > 1) {
    const stats = videoCache.stats
    await logError(
      "info",
      `Rodada: ${stats.renders} vídeo(s) renderizado(s), ${stats.hits} reaproveitado(s) entre canais${roundSongKey ? ` · música: ${roundSongName}` : ""}`,
      "video",
      null,
      executionId
    )
  }

  // Rollback: if all platforms failed, delete the pre-created shortlink so we don't track a dead link.
  if (successCount === 0 && linkId) {
    try {
      await prisma.link.delete({ where: { id: linkId } })
      linkId = null
      shortUrl = ""
    } catch (e) {
      await logError("warning", "Falha ao deletar shortlink após falha total de publicação — link órfão pode permanecer", "links", (e as Error).message, executionId)
    }
  }

  await prisma.execution.update({
    where: { id: executionId },
    data: { status: finalStatus, successfulPlatforms: successCount, linkId, finishedAt: new Date() },
  })

  cleanupDir(tempDir)
}

export async function GET(request: Request) {
  let user
  try {
    user = await authenticate(request)
  } catch {
    return NextResponse.json({ error: "Erro de autenticação" }, { status: 500 })
  }
  if (user instanceof NextResponse) return user

  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 })

  try {
    const execution = await prisma.execution.findUnique({
      where: { id },
      include: { results: { orderBy: { createdAt: "asc" } } },
    })

    if (!execution || execution.userId !== user.id) {
      return NextResponse.json({ error: "Execução não encontrada" }, { status: 404 })
    }

    return NextResponse.json(execution)
  } catch (e) {
    const msg = (e as Error).message
    console.error("[execute GET]", msg)
    if (msg.includes("no such table") || msg.includes("no such column")) {
      return NextResponse.json({ error: "Schema DB desatualizado" }, { status: 500 })
    }
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
