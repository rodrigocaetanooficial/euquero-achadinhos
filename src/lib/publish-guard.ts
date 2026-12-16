// Verificador pré-publicação.
//
// A API de afiliados da Shopee devolve `nodes: []` quando o item não está (ou
// deixou de estar) no programa de afiliados, e às vezes devolve o node sem o
// campo `price`. O pipeline seguia adiante com os defaults do código —
// "Produto Shopee" e `price || 0` — e publicava um anúncio com descrição
// genérica e R$ 0,00. Este módulo responde "esse anúncio pode sair?" antes de
// cada publicação.

export const PLACEHOLDER_TITLE = "Produto Shopee"

/** Preço utilizável: número finito e maior que zero. */
export function isValidPrice(price: unknown): price is number {
  return typeof price === "number" && Number.isFinite(price) && price > 0
}

/** Nome de produto ausente ou o placeholder que o pipeline inventa. */
export function isPlaceholderTitle(title: string | null | undefined): boolean {
  const t = (title || "").trim()
  return t.length === 0 || t.toLowerCase() === PLACEHOLDER_TITLE.toLowerCase()
}

/**
 * Problema no produto vindo da Shopee, ou null quando está tudo certo.
 * Sem produto real não há preço correto possível — publicar é pior que não
 * publicar.
 */
export function describeProductProblem(
  product: { productName?: string | null; price?: number | null } | null,
): string | null {
  if (!product) return "produto não retornado pela API da Shopee (item fora do programa de afiliados ou link inválido)"
  if (!isValidPrice(product.price)) return `preço inválido (${product.price ?? "ausente"})`
  if (isPlaceholderTitle(product.productName)) return "nome do produto ausente"
  return null
}

export interface CopyLike {
  intro: string
  beneficios: string
  cta: string
  hashtags?: string
}

/**
 * Problema na descrição gerada, ou null quando está publicável.
 * Cobre os três sintomas do incidente: descrição vazia, descrição falando de
 * "Produto Shopee" e descrição anunciando R$ 0,00.
 */
export function describeCopyProblem(
  copy: CopyLike | null,
  title: string,
  price: number,
): string | null {
  if (!copy) return "nenhum provedor de IA respondeu"
  const text = [copy.intro, copy.beneficios, copy.cta].join("\n")
  if (copy.intro.trim().length < 20) return "descrição vazia ou curta demais"
  if (!copy.beneficios.trim() && !copy.cta.trim()) return "descrição sem benefícios nem CTA"
  if (isValidPrice(price) && /R\$\s*0[.,]00/.test(text)) return "descrição anunciando R$ 0,00"
  if (!isPlaceholderTitle(title) && /produto shopee/i.test(text)) return "descrição com título genérico"
  return null
}

/** Instrução usada na segunda tentativa, quando a primeira saiu genérica. */
export const REGENERATE_COPY_INSTRUCTION =
  "A descrição anterior foi considerada genérica. Escreva uma descrição específica para ESTE produto, " +
  "usando as palavras do nome dele, o preço exato informado e uma chamada para ação clara. " +
  "Nunca escreva 'Produto Shopee' e nunca invente um preço diferente do informado."
