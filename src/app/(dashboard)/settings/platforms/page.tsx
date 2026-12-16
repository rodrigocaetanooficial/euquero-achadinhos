"use client"

import { PlatformsSettings } from "../platforms-page"
import { useLanguage } from "@/hooks/use-language"

export default function PlatformsPage() {
  const { lang } = useLanguage()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {lang === "en" ? "Platforms" : "Plataformas"}
        </h1>
      </div>
      <PlatformsSettings />
    </div>
  )
}
