"use client"

import { useLanguage } from "@/hooks/use-language"
import { tt } from "@/lib/ui-text"

/**
 * Texto da interface. Escreva a tela em ingles (idioma padrao / exigido nas
 * revisoes de plataforma) e o PT entra pelo dicionario em `@/lib/ui-text`.
 * Sem traducao cadastrada o texto aparece em ingles — nunca quebra a tela.
 *
 *   <T>Publish</T>            -> texto dentro do JSX
 *   const t = useT(); t("Publish")  -> para atributos (placeholder, title, label)
 */
export function T({ children }: { children: string }) {
  const { lang } = useLanguage()
  return <>{tt(children, lang)}</>
}

export function useT() {
  const { lang } = useLanguage()
  return (en: string) => tt(en, lang)
}
