"use client"

import { T, useT } from "@/components/ui/t"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Save, Settings2, Eye, EyeOff, Globe, Sun, Moon } from "lucide-react"
import { useTheme } from "next-themes"
import { toast } from "sonner"
import { api, apiJson } from "@/lib/api"
import { safeLocalStorage } from "@/lib/utils"
import { useLanguage } from "@/hooks/use-language"

export default function GeneralSettingsPage() {
  const t = useT()
  const [appName, setAppName] = useState("Eu Quero Achadinhos")
  const [logoUrl, setLogoUrl] = useState("")
  const [faviconUrl, setFaviconUrl] = useState("")
  const { theme, setTheme } = useTheme()
  const { lang, changeLanguage } = useLanguage()
  const [shopeeAppId, setShopeeAppId] = useState("")
  const [shopeeSecret, setShopeeSecret] = useState("")
  const [shopeeRegion, setShopeeRegion] = useState("BR")
  const [revealed, setRevealed] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    api("/api/config?key=general").then(r => r.json()).then(data => {
      if (data.value) {
        const v = data.value as Record<string, string>
        if (v.appName) setAppName(v.appName)
        if (v.logoUrl) { setLogoUrl(v.logoUrl); safeLocalStorage.setItem("site_logo", v.logoUrl) }
        if (v.faviconUrl) { setFaviconUrl(v.faviconUrl); safeLocalStorage.setItem("site_favicon", v.faviconUrl) }
        if (v.shopeeAppId) setShopeeAppId(v.shopeeAppId)
        if (v.shopeeSecret) setShopeeSecret(v.shopeeSecret)
        if (v.shopeeRegion) setShopeeRegion(v.shopeeRegion)
      }
    }).catch(() => {})
  }, [])

  const handleLogo = (e: React.ChangeEvent<HTMLInputElement>, key: string, setter: (v: string) => void) => {
    const f = e.target.files?.[0]; if (!f || !f.type.startsWith("image/")) return
    const r = new FileReader(); r.onload = ev => { const u = ev.target?.result as string; setter(u); safeLocalStorage.setItem(key, u); window.dispatchEvent(new Event("storage")) }; r.readAsDataURL(f)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await apiJson("/api/config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: "general", value: { appName, logoUrl, faviconUrl, shopeeAppId, shopeeSecret, shopeeRegion } }) })
      safeLocalStorage.setItem("site_name", appName); safeLocalStorage.setItem("site_logo", logoUrl); safeLocalStorage.setItem("site_favicon", faviconUrl)
      // Dispatch custom event so same-tab listeners (sidebar, dynamic-favicon) react immediately
      // Note: window.dispatchEvent(new Event("storage")) does NOT fire cross-window storage listeners on the same tab
      window.dispatchEvent(new CustomEvent("site-branding-updated", { detail: { appName, logoUrl, faviconUrl } }))
      toast.success("Salvo")
    } catch (e) {
      toast.error(`Erro ao salvar: ${e instanceof Error ? e.message : "desconhecido"}`)
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Settings2 className="w-6 h-6 text-primary shrink-0" />
            <T>General settings</T>
          </h1>
        </div>
      </div>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Settings2 className="w-4.5 h-4.5 text-primary" />
            Identidade Visual
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold">Altere as marcas visuais do seu dashboard</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold"><T>Application name</T></Label>
            <Input value={appName} onChange={e => setAppName(e.target.value)} className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-medium" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Logotipo</Label>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0 shadow-md border border-border/20 overflow-hidden">
                {logoUrl ? <img src={logoUrl} className="w-full h-full object-cover" alt="Logo preview" /> : "S"}
              </div>
              <label className="flex-1 cursor-pointer">
                <div className="border border-dashed border-border/80 hover:border-primary/50 dark:hover:border-primary/40 rounded-xl p-3.5 text-center text-xs text-muted-foreground hover:text-primary transition-all font-semibold bg-muted/20">
                  {logoUrl ? "Alterar imagem do logotipo" : "Enviar imagem do logotipo (PNG)"}
                </div>
                <input type="file" accept="image/*" onChange={e => handleLogo(e, "site_logo", setLogoUrl)} className="hidden" />
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Favicon</Label>
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-muted border border-border/40 flex items-center justify-center shrink-0 overflow-hidden">
                {faviconUrl ? <img src={faviconUrl} className="w-full h-full object-cover" alt="Favicon preview" /> : "ico"}
              </div>
              <label className="flex-1 cursor-pointer">
                <div className="border border-dashed border-border/80 hover:border-primary/50 dark:hover:border-primary/40 rounded-xl p-2.5 text-center text-xs text-muted-foreground hover:text-primary transition-all font-semibold bg-muted/20">
                  {faviconUrl ? "Alterar Favicon" : "Enviar Favicon (32x32)"}
                </div>
                <input type="file" accept="image/*,.ico" onChange={e => handleLogo(e, "site_favicon", setFaviconUrl)} className="hidden" />
              </label>
            </div>
          </div>
          
          <div className="space-y-2 pt-2 border-t border-border/20 mt-4">
            <Label className="text-xs font-semibold">Tema do Painel</Label>
            <div className="flex items-center gap-3">
              <Button
                variant={theme === "light" ? "default" : "outline"}
                className="w-full justify-start h-10 gap-3 font-semibold"
                onClick={() => setTheme("light")}
              >
                <Sun className="w-4 h-4 text-amber-500" /> Modo Claro
              </Button>
              <Button
                variant={theme === "dark" ? "default" : "outline"}
                className="w-full justify-start h-10 gap-3 font-semibold"
                onClick={() => setTheme("dark")}
              >
                <Moon className="w-4 h-4" /> Modo Escuro
              </Button>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-border/20 mt-4">
            <Label className="text-xs font-semibold">Language / Idioma</Label>
            <div className="flex items-center gap-3">
              <Button
                variant={lang === "en" ? "default" : "outline"}
                className="w-full justify-start h-10 gap-3 font-semibold"
                onClick={() => changeLanguage("en")}
              >
                <Globe className="w-4 h-4 text-primary" /> English
              </Button>
              <Button
                variant={lang === "pt" ? "default" : "outline"}
                className="w-full justify-start h-10 gap-3 font-semibold"
                onClick={() => changeLanguage("pt")}
              >
                <Globe className="w-4 h-4 text-emerald-500" /> Português
              </Button>
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              <T>Default language for your account. The panel opens in English; if you choose Portuguese, all screens are in Portuguese.</T>
            </p>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Globe className="w-4.5 h-4.5 text-primary" />
            Shopee Affiliate API
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Credentials for the official affiliate program, used for automatic shortening</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">App ID</Label>
            <Input value={shopeeAppId} onChange={e => setShopeeAppId(e.target.value)} className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-medium" />
          </div>
          
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">App Secret</Label>
            <div className="relative">
              <Input type={revealed ? "text" : "password"} value={shopeeSecret} onChange={e => setShopeeSecret(e.target.value)} className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-medium pr-10" />
              <button onClick={() => setRevealed(!revealed)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold"><T>Affiliate region</T></Label>
            <Input value={shopeeRegion} onChange={e => setShopeeRegion(e.target.value)} className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 font-medium" />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end pt-2">
        <Button onClick={handleSave} disabled={saving} className="rounded-xl font-bold min-w-[140px] shadow-sm">
          <Save className="w-4 h-4 mr-2" />
          {saving ? t("Saving...") : t("Save settings")}
        </Button>
      </div>
    </div>
  )
}
