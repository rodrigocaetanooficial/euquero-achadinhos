import { z } from "zod"

// Opções do TikTok escolhidas pelo criador na tela de confirmação
// (exigidas pelas diretrizes de compartilhamento: privacidade, interações e
// divulgação de conteúdo patrocinado/marca própria).
export const tiktokOptionsSchema = z.object({
  privacy_level: z.enum(["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"]).optional(),
  disable_comment: z.boolean().optional(),
  disable_duet: z.boolean().optional(),
  disable_stitch: z.boolean().optional(),
  brand_content: z.boolean().optional(),
  brand_organic: z.boolean().optional(),
})

export const executeSchema = z.object({
  url: z.string().url("URL inválida").min(1),
  platforms: z.array(z.string()).optional(),
  source: z.enum(["manual", "hermes", "api", "scheduler"]).optional(),
  tiktok: tiktokOptionsSchema.optional(),
})

export const createLinkSchema = z.object({
  productUrl: z.string().url("URL inválida").min(1),
  productName: z.string().optional(),
})

export const apiKeyHeader = z.object({
  authorization: z.string().startsWith("Bearer ", "Formato: Bearer <api_key>").optional(),
})

export type ExecuteInput = z.infer<typeof executeSchema>
export type CreateLinkInput = z.infer<typeof createLinkSchema>
