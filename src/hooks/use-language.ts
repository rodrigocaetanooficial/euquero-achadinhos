"use client"

import { useState, useEffect } from "react"
import { setUiLang } from "@/lib/ui-text"

const LANG_KEY = "euquero_lang"

export function useLanguage() {
  // Padrao ingles (idioma das revisoes); o idioma da conta sobrescreve depois de montar.
  const [lang, setLang] = useState<'pt' | 'en'>('en')

  useEffect(() => {
    // Atalho local: responde na hora, antes da resposta do servidor.
    const stored = localStorage.getItem(LANG_KEY) as 'pt' | 'en' | null
    if (stored) {
      setLang(stored)
      document.documentElement.lang = stored
    }

    // Fonte da verdade: o idioma gravado na conta (Configuracoes > Geral).
    fetch("/api/users/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return
        const account: 'pt' | 'en' = d.language === 'pt' ? 'pt' : 'en'
        setLang(account)
        setUiLang(account)
        document.documentElement.lang = account
        localStorage.setItem(LANG_KEY, account)
      })
      .catch(() => {})

    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ lang: 'pt' | 'en' }>
      if (customEvent.detail && customEvent.detail.lang) {
        setLang(customEvent.detail.lang)
      }
    }

    window.addEventListener("euquero-lang-change", handleLangChange)
    return () => {
      window.removeEventListener("euquero-lang-change", handleLangChange)
    }
  }, [])

  // Mantem o idioma acessivel fora do React (tt() em modulos/utilidades).
  useEffect(() => {
    setUiLang(lang)
  }, [lang])

  const changeLanguage = async (newLang: 'pt' | 'en') => {
    // Fonte da verdade e a CONTA (Configuracoes > Geral): o servidor le
    // User.language para renderizar as telas. O localStorage e so um atalho
    // para a interface responder na hora.
    localStorage.setItem(LANG_KEY, newLang)
    setLang(newLang)
    setUiLang(newLang)
    document.documentElement.lang = newLang
    // Precisa ESPERAR gravar: recarregar antes cancela este PUT e a escolha se perde.
    try {
      await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: newLang }),
      })
    } catch {}
    const event = new CustomEvent("euquero-lang-change", { detail: { lang: newLang } })
    window.dispatchEvent(event)
    // Recarrega para o conteudo renderizado no servidor sair no idioma novo.
    window.location.reload()
  }

  return { lang, changeLanguage }
}
