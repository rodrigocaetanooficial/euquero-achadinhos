import type { AspectRatio } from "./video"

/**
 * Plano de renderização da RODADA (uma `Execution` = uma rodada: um produto
 * publicado, ao mesmo tempo, em todos os canais habilitados).
 *
 * Duas regras que este módulo garante:
 *
 * 1. **Uma música por rodada.** Quem estiver em "aleatória" — em qualquer canal
 *    e também no story do Instagram — toca a MESMA faixa sorteada. O sorteio
 *    acontece uma única vez, antes do loop de plataformas.
 * 2. **Um vídeo por receita.** Canais com a mesma receita (mesma mídia de
 *    origem, mesmo corte, mesmo overlay e mesma música) reaproveitam o MESMO
 *    arquivo já renderizado: o FFmpeg roda uma vez, não uma vez por canal.
 */

const ASPECTS: AspectRatio[] = ["9:16", "1:1", "4:5", "original"]

function str(value: unknown): string {
  return typeof value === "string" ? value : ""
}

function bool(value: unknown): boolean {
  return value === true
}

function asAspect(value: unknown): AspectRatio {
  const v = str(value)
  return (ASPECTS as string[]).includes(v) ? (v as AspectRatio) : "original"
}

/** Sorteia a música da rodada. `random` é injetável para teste. */
export function pickRoundSongKey(storageKeys: string[], random: () => number = Math.random): string | null {
  if (storageKeys.length === 0) return null
  const index = Math.min(storageKeys.length - 1, Math.max(0, Math.floor(random() * storageKeys.length)))
  return storageKeys[index] || null
}

/**
 * Resolve o slot de música de um canal **quando a música está ligada**:
 * - `""` (nada escolhido) ou `"random"` → a música sorteada da rodada, a mesma
 *   em todos os canais que estiverem em "aleatória";
 * - qualquer outro valor → o arquivo escolhido à mão naquele canal.
 *
 * Com a música desligada o plano devolve `""` e não chama esta função.
 */
export function resolveSongKey(configured: unknown, roundSongKey: string | null): string {
  const value = str(configured).trim()
  if (value && value !== "random") return value
  return roundSongKey || "random"
}

export type MediaStrategy = "video_first" | "video_or_image" | "image_only"

export interface PlatformRenderPlan {
  /** Estratégia efetiva de mídia deste canal. */
  mediaStrategy: MediaStrategy
  /** Gera vídeo a partir das imagens quando o anúncio não tem vídeo. */
  convertVideo: boolean
  /** Edita o vídeo do anúncio (corte, música, overlay). */
  convertExistingVideo: boolean
  /** Proporção aplicada ao vídeo. */
  aspect: AspectRatio
  /** Música ligada na config (mesmo que a mídia final acabe sendo imagem). */
  hasMusic: boolean
  /** Overlay ligado na config. */
  hasOverlay: boolean
  /** Arquivo de música resolvido ("" = sem música). */
  musicKey: string
  /** Só mistura a música se o vídeo original não tiver som. */
  musicOnlyIfNoSound: boolean
  /** Overlay aplicado no vídeo final ("" = nenhum). */
  overlayKey: string
  /** Story do Instagram (só existe nesse canal). */
  story: {
    enabled: boolean
    overlayKey: string
    musicKey: string
    musicOnlyIfNoSound: boolean
  } | null
}

/**
 * Lê a config do canal e devolve o plano de renderização — mesma decisão que a
 * rota de publicação tomava inline, agora em um lugar só e testável.
 */
export function buildPlatformRenderPlan(
  platform: string,
  cfg: Record<string, unknown>,
  ctx: { sourceHasVideo: boolean; roundSongKey: string | null },
): PlatformRenderPlan {
  let mediaStrategy = str(cfg.mediaStrategy) as MediaStrategy | ""
  if (!mediaStrategy || !["video_first", "video_or_image", "image_only"].includes(mediaStrategy)) {
    mediaStrategy = platform === "youtube-shorts" || bool(cfg.convertVideo) ? "video_first" : "video_or_image"
  }
  if (platform === "youtube-shorts") mediaStrategy = "video_first"

  const hasMusic = bool(cfg.musicEnabled)
  const hasOverlay = !!(str(cfg.overlayImage) || str(cfg.existingOverlayImage))
  const hasEffects = hasMusic || hasOverlay

  const convertVideo = mediaStrategy === "video_first" || (hasEffects && mediaStrategy !== "image_only")
  const convertExistingVideo =
    platform === "youtube-shorts"
      ? true
      : (mediaStrategy === "video_first" || mediaStrategy === "video_or_image") && (bool(cfg.convertExistingVideo) || hasEffects)

  const aspect: AspectRatio =
    platform === "youtube-shorts"
      ? "9:16"
      : convertExistingVideo
        ? asAspect(cfg.existingVideoAspect)
        : asAspect(cfg.videoAspect)

  const overlayKey =
    convertExistingVideo && ctx.sourceHasVideo
      ? str(cfg.existingOverlayImage) || str(cfg.overlayImage)
      : str(cfg.overlayImage)

  const storyEnabled = platform === "instagram" && cfg.storiesEnabled !== false
  const storyMusicEnabled = storyEnabled && bool(cfg.storyMusicEnabled)

  return {
    mediaStrategy,
    convertVideo,
    convertExistingVideo,
    aspect,
    hasMusic,
    hasOverlay,
    musicKey: hasMusic ? resolveSongKey(cfg.musicFile, ctx.roundSongKey) : "",
    musicOnlyIfNoSound: bool(cfg.musicOnlyIfNoSound),
    overlayKey,
    story: storyEnabled
      ? {
          enabled: true,
          overlayKey: str(cfg.storyOverlayImage),
          musicKey: storyMusicEnabled ? resolveSongKey(cfg.storyMusicFile, ctx.roundSongKey) : "",
          musicOnlyIfNoSound: bool(cfg.storyMusicOnlyIfNoSound),
        }
      : null,
  }
}

export interface RenderRecipe {
  /** Identidade da mídia de origem da rodada (vídeo do anúncio ou imagens). */
  sourceId: string
  mediaStrategy: MediaStrategy
  aspect: AspectRatio
  convertExistingVideo: boolean
  overlayKey: string
  musicKey: string
  musicOnlyIfNoSound: boolean
}

/** Monta a receita do vídeo final de um canal a partir do plano da rodada. */
export function recipeFromPlan(plan: PlatformRenderPlan, sourceId: string): RenderRecipe {
  return {
    sourceId,
    mediaStrategy: plan.mediaStrategy,
    aspect: plan.aspect,
    convertExistingVideo: plan.convertExistingVideo,
    overlayKey: plan.overlayKey,
    musicKey: plan.musicKey,
    musicOnlyIfNoSound: plan.musicOnlyIfNoSound,
  }
}

/**
 * Chave canônica da receita: dois canais com o mesmo resultado final geram a
 * MESMA chave (e portanto compartilham um único arquivo renderizado), mesmo que
 * tenham sido configurados separadamente e chegado nela por caminhos diferentes.
 */
export function buildRecipeKey(recipe: RenderRecipe): string {
  return [
    `src:${recipe.sourceId}`,
    `strategy:${recipe.mediaStrategy}`,
    `aspect:${recipe.aspect}`,
    `edit:${recipe.convertExistingVideo ? 1 : 0}`,
    `overlay:${recipe.overlayKey || "none"}`,
    `music:${recipe.musicKey || "none"}`,
    `sound-guard:${recipe.musicOnlyIfNoSound ? 1 : 0}`,
  ].join("|")
}

/** Descrição curta da receita, para o log da publicação. */
export function describeRecipe(recipe: RenderRecipe): string {
  return [
    recipe.aspect,
    recipe.overlayKey ? `overlay ${recipe.overlayKey}` : "sem overlay",
    recipe.musicKey ? `música ${recipe.musicKey}` : "sem música",
    recipe.musicOnlyIfNoSound ? "música só se o vídeo estiver mudo" : "",
  ]
    .filter(Boolean)
    .join(" · ")
}

export interface ReusableRender {
  videoUrl: string
  /** Arquivo renderizado (vazio quando é o próprio vídeo do anúncio, sem edição). */
  videoPath: string
  /** Mídia base antes de música/overlay — é dela que o story do Instagram parte. */
  baseVideoPath: string
  /** Canal que renderizou (o log mostra quem originou o reaproveitamento). */
  renderedBy: string
}

/** Cache de vídeos renderizados dentro da rodada, com contadores para o log. */
export class RoundRenderCache {
  private entries = new Map<string, ReusableRender>()
  private hitCount = 0
  private renderCount = 0

  /** Consulta sem contabilizar (usado para decidir se o reaproveitamento serve). */
  peek(key: string): ReusableRender | undefined {
    return this.entries.get(key)
  }

  /** Consulta contabilizando o reaproveitamento. */
  get(key: string): ReusableRender | undefined {
    const entry = this.entries.get(key)
    if (entry) this.hitCount++
    return entry
  }

  set(key: string, render: ReusableRender): void {
    this.entries.set(key, render)
    this.renderCount++
  }

  get stats(): { hits: number; renders: number; reused: number } {
    return { hits: this.hitCount, renders: this.renderCount, reused: this.entries.size }
  }
}
