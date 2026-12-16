"use client"

import { useEffect, useState } from "react"
import { safeLocalStorage } from "@/lib/utils"

export function DynamicFavicon() {
  const [favicon, setFavicon] = useState<string | null>(null)

  useEffect(() => {
    const stored = safeLocalStorage.getItem("site_favicon")
    if (stored) setFavicon(stored)

    // Load site favicon configuration from database
    fetch(`/api/config?key=general`)
      .then(r => r.json())
      .then(data => {
        if (data?.value?.faviconUrl) {
          setFavicon(data.value.faviconUrl)
          safeLocalStorage.setItem("site_favicon", data.value.faviconUrl)
        }
      })
      .catch(() => {})

    const handleStorage = () => {
      const s = safeLocalStorage.getItem("site_favicon")
      if (s) setFavicon(s)
    }
    // site-branding-updated fires in the same tab (storage event is cross-tab only)
    const handleBranding = (e: Event) => {
      const detail = (e as CustomEvent).detail as { faviconUrl?: string }
      if (detail?.faviconUrl) setFavicon(detail.faviconUrl)
    }
    window.addEventListener("storage", handleStorage)
    window.addEventListener("site-branding-updated", handleBranding)
    return () => {
      window.removeEventListener("storage", handleStorage)
      window.removeEventListener("site-branding-updated", handleBranding)
    }
  }, [])

  useEffect(() => {
    // Always ensure favicons point to the correct icons; override when a custom one is set
    const links = document.querySelectorAll("link[rel~='icon']")
    if (favicon) {
      // If a custom favicon URL is configured, apply it to the primary icon link
      let link = document.querySelector("link[rel='icon']") as HTMLLinkElement
      if (!link) {
        link = document.createElement("link")
        link.rel = "icon"
        document.head.appendChild(link)
      }
      link.href = favicon
    }
    // If no custom favicon, the static links from <head> (set via Next.js metadata) remain
  }, [favicon])

  return null
}
