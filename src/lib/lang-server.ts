import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import type { UiLang } from "@/lib/ui-text"

/** Normaliza o valor gravado no banco (qualquer coisa fora de "pt" cai em "en"). */
export function normalizeLang(value: unknown): UiLang {
  return value === "pt" ? "pt" : "en"
}

/**
 * Idioma padrao do usuario logado, lido do BANCO (coluna `User.language`).
 * E o que vale nas telas renderizadas no servidor. Padrao: ingles — o idioma
 * das revisoes de plataforma (Meta/TikTok) e do texto escrito no codigo; o PT
 * entra pelo dicionario em `@/lib/ui-text`.
 *
 * A escolha e feita em Configuracoes > Geral (ou no menu Idioma da lateral) e
 * fica gravada na conta, nao no navegador.
 */
export async function getUserLang(userId: string): Promise<UiLang> {
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { language: true } })
    return normalizeLang(user?.language)
  } catch {
    return "en"
  }
}

/** Idioma do usuario da sessao (para telas que nao recebem o userId). */
export async function getSessionLang(): Promise<UiLang> {
  const session = await auth()
  const userId = (session?.user as { id?: string } | undefined)?.id
  return userId ? getUserLang(userId) : "en"
}
