import { prisma } from "@/lib/prisma"

export interface CopyResult {
  intro: string
  beneficios: string
  cta: string
  hashtags: string
}

interface LLMProvider {
  name: string
  base_url: string
  api_key: string
  primary_model: string
  fallback_model?: string
  enabled: boolean
  is_primary: boolean
}

async function getStoredProviders(): Promise<LLMProvider[]> {
  const row = await prisma.systemConfig.findUnique({ where: { key: "llm_providers" } })
  if (!row) return []
  try {
    return JSON.parse(row.value)
  } catch {
    return []
  }
}

export async function listLlmProviders(): Promise<LLMProvider[]> {
  return getStoredProviders()
}

async function getStoredPrompt(): Promise<{ systemPrompt: string; userTemplate: string }> {
  const row = await prisma.systemConfig.findUnique({ where: { key: "llm_prompt" } })
  if (!row) return { systemPrompt: "", userTemplate: "" }
  try {
    return JSON.parse(row.value)
  } catch {
    return { systemPrompt: "", userTemplate: "" }
  }
}

export function getPrimaryProvider(providers: LLMProvider[]): LLMProvider | null {
  const enabled = providers.filter((p) => p.enabled && p.api_key)
  const primary = enabled.find((p) => p.is_primary)
  return primary || enabled[0] || null
}

export function getFallbackProvider(providers: LLMProvider[]): LLMProvider | null {
  return providers.filter((p) => p.enabled && p.api_key && !p.is_primary)[0] || null
}

async function callLLM(provider: LLMProvider, systemPrompt: string, userPrompt: string): Promise<string | null> {
  if (!provider.api_key) return null

  const baseUrl = provider.base_url.replace(/\/$/, "")
  const url = `${baseUrl}/chat/completions`
  const model = provider.primary_model

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.api_key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
        temperature: 0.7,
        max_tokens: 1000,
      }),
      signal: AbortSignal.timeout(60000),
    })

    if (!res.ok) return null

    const data = await res.json()
    return data?.choices?.[0]?.message?.content || null
  } catch {
    return null
  }
}

export function parseCopyContent(content: string): CopyResult {
  try {
    const parsed = JSON.parse(content)
    return {
      intro: parsed.intro || "",
      beneficios: ensureLineBreaks(parsed.beneficios || ""),
      cta: parsed.cta || "",
      hashtags: parsed.hashtags || "",
    }
  } catch {
    return {
      intro: content.slice(0, 200),
      beneficios: "",
      cta: "",
      hashtags: "",
    }
  }
}

export function ensureLineBreaks(text: string): string {
  if (!text) return text
  if (text.includes("\n")) return text
  // Split on emoji boundaries when benefits are jammed together.
  // NOTE: emojis above U+FFFF (e.g., 💪🔍💫) are stored as UTF-16 surrogate pairs
  // in JS strings. A regex without the `u` flag sees each half as a match and
  // corrupts the string. The `u` flag tells the engine to interpret the pattern
  // as Unicode code points, preserving surrogate pairs intact.
  const emojiPattern = /([\u{1F4AA}\u{1F50D}\u{1F4AB}\u{1F44D}\u{1F4BC}\u{1F3AF}\u{2705}\u{2B50}\u{1F525}\u{1F4A1}\u{1F381}\u{1F4E6}\u{1F3F7}\u{2714}\u{FE0F}])/gu
  const split = text
    .replace(emojiPattern, "\n$1")
    .replace(/^\n/, "")
    .trim()
  return split || text
}

export async function generateCopy(title: string, price: number, link: string, platformCustomPrompt?: string): Promise<CopyResult | null> {
  const [providers, promptConfig] = await Promise.all([getStoredProviders(), getStoredPrompt()])

  let systemPrompt: string

  if (platformCustomPrompt) {
    // When a platform has a custom prompt, build a focused system prompt that
    // puts the platform-specific instructions FIRST so they override any
    // conflicting rules from the stored base prompt.
    systemPrompt = `Você é um copywriter especializado em marketing de afiliados da Shopee no Brasil.

INSTRUÇÕES OBRIGATÓRIAS PARA ESTA PLATAFORMA (têm prioridade absoluta sobre qualquer outra regra):
${platformCustomPrompt}

RESPONDA APENAS com JSON válido contendo as chaves: intro, beneficios, cta, hashtags.
Não inclua markdown, crases ou comentários — apenas o JSON puro.
No campo "beneficios", cada benefício deve estar em uma linha separada, usando \n como separador. Nunca junte todos os beneficios em uma única linha.`
  } else {
    systemPrompt = (promptConfig.systemPrompt || "Você é um copywriter especializado em marketing de afiliados. Gere copys criativas e persuasivas para produtos da Shopee. Responda em JSON com as chaves: intro, beneficios, cta, hashtags.") +
      "\nNo campo \"beneficios\", cada benefício deve estar em uma linha separada, usando \\n como separador. Nunca junte todos os beneficios em uma única linha."
  }

  const userTemplate = promptConfig.userTemplate || "Produto: {titulo} - Preço: R$ {preco} - Link: {link_afiliado}"

  const formattedPrice = price.toFixed(2).replace(".", ",")
  let userPrompt = userTemplate
    .replace(/{titulo}/g, title)
    .replace(/{preco}/g, formattedPrice)
    .replace(/{link_afiliado}/g, link)

  if (platformCustomPrompt) {
    // Also append to user prompt to reinforce — some models give user prompt higher weight
    userPrompt += `\n\nLEMBRETE FINAL OBRIGATÓRIO: ${platformCustomPrompt}`
  }

  const primary = getPrimaryProvider(providers)
  if (primary) {
    const content = await callLLM(primary, systemPrompt, userPrompt)
    if (content) {
      const result = parseCopyContent(content)
      if (result.intro) return result
    }
    if (primary.fallback_model) {
      const fbContent = await callLLM({ ...primary, primary_model: primary.fallback_model }, systemPrompt, userPrompt)
      if (fbContent) {
        const result = parseCopyContent(fbContent)
        if (result.intro) return result
      }
    }
  }

  const fallback = getFallbackProvider(providers)
  if (fallback) {
    const content = await callLLM(fallback, systemPrompt, userPrompt)
    if (content) {
      const result = parseCopyContent(content)
      if (result.intro) return result
    }
    if (fallback.fallback_model) {
      const fbContent = await callLLM({ ...fallback, primary_model: fallback.fallback_model }, systemPrompt, userPrompt)
      if (fbContent) {
        const result = parseCopyContent(fbContent)
        if (result.intro) return result
      }
    }
  }

  return null
}

// ── Curadoria Inteligente: segunda opinião de IA (seção 15 do documento) ──
// A IA COMPLEMENTA o score de regras, nunca decide sozinha: se ela falhar ou
// devolver lixo, a nota objetiva continua valendo. Números fora da faixa são
// descartados (e por isso a confiança não sobe com suposta precisão).
export interface CurationAiVerdict {
  utility: number
  innovation: number
  visual_appeal: number
  social_potential: number
  editorial_fit: "low" | "medium" | "high"
  reasons: string[]
}

const AI_SYSTEM_PROMPT = `Você é um curador de "achadinhos" para redes sociais no Brasil.
Analise o produto como editor: o público tem maior interesse em tecnologia, eletrônicos, casa, cozinha, organização, utilidades e produtos inovadores.
Avalie o produto pelos 4 critérios abaixo e diga o quanto ele combina com o público.
Responda APENAS JSON válido, sem markdown, com as chaves: utility, innovation, visual_appeal, social_potential, editorial_fit, reasons.
- utility, innovation, visual_appeal, social_potential: inteiros de 0 a 20
- editorial_fit: "low", "medium" ou "high"
- reasons: lista curta de motivos em português, sem emoji, sem inventar dados que não foram informados
Não afirme que o produto vende bem ou tem boa nota se esses dados não foram passados.`

const EDITORIAL_FIT_WEIGHT = { low: 0, medium: 5, high: 10 } as const

export function parseCurationVerdict(content: string): CurationAiVerdict | null {
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(content)
  } catch {
    // Algum provedor embrulha o JSON em ```json ... ``` — tira o invólucro.
    const match = content.match(/\{[\s\S]*\}/)
    if (!match) return null
    try {
      parsed = JSON.parse(match[0])
    } catch {
      return null
    }
  }

  const num = (key: string): number => {
    const v = Number(parsed[key])
    if (!Number.isFinite(v)) return 0
    return Math.max(0, Math.min(20, Math.round(v)))
  }
  const fit = parsed.editorial_fit
  const reasons = Array.isArray(parsed.reasons)
    ? parsed.reasons.filter((r): r is string => typeof r === "string").slice(0, 6)
    : []

  return {
    utility: num("utility"),
    innovation: num("innovation"),
    visual_appeal: num("visual_appeal"),
    social_potential: num("social_potential"),
    editorial_fit: fit === "low" || fit === "high" ? fit : "medium",
    reasons,
  }
}

/** Nota máxima que a avaliação por IA pode somar ao score de regras. */
export const CURATION_AI_MAX_BONUS = 15

/**
 * Avaliação por IA de um candidato. Devolve null quando nenhum provedor
 * responde — o chamador segue com o score de regras e apenas anota que a IA
 * não opinou, sem derrubar a curadoria.
 */
export async function curateWithAi(
  product: { name: string; price: number; category: string; sales: number }
): Promise<{ verdict: CurationAiVerdict; bonus: number } | null> {
  const providers = await getStoredProviders()
  const userPrompt = [
    `Produto: ${product.name}`,
    `Categoria: ${product.category || "desconhecida"}`,
    `Preço: R$ ${product.price.toFixed(2)}`,
    `Vendas: ${product.sales > 0 ? product.sales : "não informado"}`,
  ].join("\n")

  const primary = getPrimaryProvider(providers)
  const fallback = getFallbackProvider(providers)
  for (const provider of [primary, fallback]) {
    if (!provider) continue
    const content = await callLLM(provider, AI_SYSTEM_PROMPT, userPrompt)
    if (!content) continue
    const verdict = parseCurationVerdict(content)
    if (!verdict) continue
    const raw =
      verdict.utility + verdict.innovation + verdict.visual_appeal + verdict.social_potential
    const bonus = Math.min(
      CURATION_AI_MAX_BONUS,
      Math.round((raw / 80) * 10 + EDITORIAL_FIT_WEIGHT[verdict.editorial_fit])
    )
    return { verdict, bonus }
  }
  return null
}

export function fallbackCopy(title: string, price: number): CopyResult {
  const formattedPrice = price.toFixed(2).replace(".", ",")
  return {
    intro: `🔥 ${title} — apenas R$ ${formattedPrice}!`,
    beneficios: "Melhor preço, frete grátis, cupom exclusivo",
    cta: "Clique no link e aproveite!",
    hashtags: "#shopee #ofertas #promoção",
  }
}

export async function fetchAvailableModels(baseUrl: string, apiKey: string): Promise<string[] | null> {
  try {
    const url = `${baseUrl.replace(/\/$/, "")}/models`
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) return null
    const data = await res.json()
    return (data.data || []).map((m: { id: string }) => m.id).filter(Boolean)
  } catch {
    return null
  }
}
