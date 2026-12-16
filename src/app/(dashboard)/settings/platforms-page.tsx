"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Eye, EyeOff, ImagePlus, Globe, Sparkles, Music, Video, PenTool, Loader2, X, ChevronDown, Save, TestTube } from "lucide-react"
import PlatformIcon from "@/components/platform-icon"
import { toast } from "sonner"
import { api, apiUrl } from "@/lib/api"
import { useLanguage } from "@/hooks/use-language"
import { T, useT } from "@/components/ui/t"

const platformDefs: Record<string, { label: string; color: string; fields: { key: string; label: string; isSecret?: boolean; placeholder?: string }[] }> = {
  whatsapp: { label: "WhatsApp", color: "#25D366", fields: [{ key: "api_key", label: "API Key", isSecret: true }, { key: "api_url", label: "Evolution API URL" }, { key: "group_id", label: "Group ID" }, { key: "phone_number_id", label: "Phone Number ID" }] },
  facebook: { label: "Facebook Feed", color: "#1877F2", fields: [{ key: "access_token", label: "Access Token", isSecret: true }, { key: "app_id", label: "App ID" }, { key: "app_secret", label: "App Secret", isSecret: true }, { key: "page_id", label: "Page ID" }] },
  instagram: { label: "Instagram Feed", color: "#E4405F", fields: [{ key: "access_token", label: "Access Token", isSecret: true }, { key: "app_id", label: "App ID" }, { key: "app_secret", label: "App Secret", isSecret: true }, { key: "ig_user_id", label: "Instagram User ID" }] },
  telegram: { label: "Telegram", color: "#0088CC", fields: [{ key: "bot_token", label: "Bot Token", isSecret: true }, { key: "chat_id", label: "Chat ID / Channel" }] },
  tiktok: { label: "TikTok", color: "#000000", fields: [{ key: "access_token", label: "Access Token", isSecret: true }, { key: "client_key", label: "Client Key" }, { key: "client_secret", label: "Client Secret", isSecret: true }, { key: "open_id", label: "Open ID" }] },
  pinterest: { label: "Pinterest", color: "#BD081C", fields: [{ key: "access_token", label: "Access Token", isSecret: true }, { key: "app_id", label: "App ID" }, { key: "board_id", label: "Board ID" }] },
  "youtube-shorts": { label: "YouTube Shorts", color: "#FF0000", fields: [{ key: "access_token", label: "Access Token (OAuth2)", isSecret: true }, { key: "refresh_token", label: "Refresh Token", isSecret: true }, { key: "client_id", label: "Client ID" }, { key: "client_secret", label: "Client Secret", isSecret: true }, { key: "channel_id", label: "Channel ID" }] },
}

interface PlatformData {
  enabled: boolean; storiesEnabled?: boolean; convertVideo: boolean; convertExistingVideo: boolean
  musicEnabled: boolean; musicFile: string; musicOnlyIfNoSound: boolean; overlayImage: string; imageOverlayImage: string; existingOverlayImage: string; storyOverlayImage: string; customPrompt: string
  videoAspect: "original" | "9:16" | "1:1" | "4:5"
  existingVideoAspect: "original" | "9:16" | "1:1" | "4:5"
  fields: Record<string, string>
  mediaStrategy?: "video_first" | "video_or_image" | "image_only"
  storyMusicEnabled?: boolean
  storyMusicFile?: string
  storyMusicOnlyIfNoSound?: boolean
}
const defaultPlatformData: PlatformData = { enabled: false, storiesEnabled: true, convertVideo: false, convertExistingVideo: false, musicEnabled: false, musicFile: "", musicOnlyIfNoSound: false, overlayImage: "", imageOverlayImage: "", existingOverlayImage: "", storyOverlayImage: "", customPrompt: "", videoAspect: "original", existingVideoAspect: "original", fields: {}, mediaStrategy: "video_first", storyMusicEnabled: false, storyMusicFile: "", storyMusicOnlyIfNoSound: false }

export function PlatformsSettings() {
  const { lang } = useLanguage()
  const t = useT()
  const [platforms, setPlatforms] = useState<Record<string, PlatformData>>({})
  const [activeTab, setActiveTab] = useState<string>("instagram")
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [testing, setTesting] = useState<string | null>(null)
  const [slideshowOverlayModal, setSlideshowOverlayModal] = useState<string | null>(null)
  const [existingOverlayModal, setExistingOverlayModal] = useState<string | null>(null)
  const [imageOverlayModal, setImageOverlayModal] = useState<string | null>(null)
  const [storyOverlayModal, setStoryOverlayModal] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [songs, setSongs] = useState<{ storageKey: string; name: string; duration: number }[]>([])
  const [overlays, setOverlays] = useState<{ id: string; name: string; storageKey: string; dimensions: string | null }[]>([])

  useEffect(() => {
    api("/api/media?type=music").then(r => r.json()).then(data => setSongs(data.assets || [])).catch(() => {})
    api("/api/media?type=overlay").then(r => r.json()).then(data => setOverlays(data.assets || [])).catch(() => {})
  }, [])

  const [playingSong, setPlayingSong] = useState<string | null>(null)
  const [audioElement, setAudioElement] = useState<HTMLAudioElement | null>(null)

  const togglePlaySong = (storageKey: string) => {
    if (playingSong === storageKey) {
      audioElement?.pause()
      setPlayingSong(null)
    } else {
      audioElement?.pause()
      const url = apiUrl(`/api/media/serve?file=${encodeURIComponent(storageKey)}`)
      const audio = new Audio(url)
      audio.play()
      audio.onended = () => setPlayingSong(null)
      setAudioElement(audio)
      setPlayingSong(storageKey)
    }
  }

  const stopAudio = () => {
    if (audioElement) {
      audioElement.pause()
      setPlayingSong(null)
    }
  }

  useEffect(() => {
    stopAudio()
  }, [activeTab])

  useEffect(() => {
    return () => {
      if (audioElement) {
        audioElement.pause()
      }
    }
  }, [audioElement])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search)
      if (params.get("success") === "tiktok") {
        toast.success("TikTok conectado com sucesso!")
        window.history.replaceState({}, document.title, window.location.pathname)
      } else if (params.get("error")) {
        const error = params.get("error")
        toast.error(`Falha ao conectar TikTok: ${error}`)
        window.history.replaceState({}, document.title, window.location.pathname)
      }
    }
  }, [])

  const renderOverlaySelector = (
    label: string,
    currentValue: string, 
    onSelect: (val: string) => void, 
    onClear: () => void, 
    isOpen: boolean,
    setIsOpen: (open: boolean) => void,
    title: string
  ) => {
    const selectedOverlay = overlays.find(o => o.storageKey === currentValue)
    return (
      <div className="space-y-1.5 w-full">
        <Label className="text-xs font-semibold text-muted-foreground">{label}</Label>
        {currentValue ? (
          <div className="flex items-center gap-3 p-2.5 bg-zinc-50 dark:bg-zinc-950/20 border border-border/40 rounded-xl relative group">
            <div className="w-12 h-12 rounded-lg bg-muted/40 flex items-center justify-center overflow-hidden border border-border/20 shrink-0">
              {currentValue.match(/\.(mp4|webm|mov|ogg|avi|mkv)$/i) ? (
                <video src={apiUrl(`/api/media/serve?file=${encodeURIComponent(currentValue)}`)} className="w-full h-full object-cover" muted loop autoPlay playsInline />
              ) : (
                <img src={apiUrl(`/api/media/serve?file=${encodeURIComponent(currentValue)}`)} alt={selectedOverlay?.name || "Overlay"} className="w-full h-full object-cover" />
                  )}
                </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-foreground truncate">{selectedOverlay?.name || currentValue.split('/').pop() || "Overlay"}</p>
              <p className="text-xs text-muted-foreground font-semibold"><T>Active watermark / overlay</T></p>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              className="w-8 h-8 rounded-lg shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10" 
              onClick={onClear}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger render={
              <Button variant="outline" className="w-full h-10 border-dashed border-border/60 rounded-xl text-xs font-bold gap-2 text-muted-foreground hover:text-foreground hover:bg-muted/20">
                <ImagePlus className="w-4 h-4 text-primary" />
                <T>Select overlay / watermark</T>
              </Button>
            } />
            <DialogContent className="sm:max-w-2xl rounded-2xl border-border/40">
              <DialogHeader>
                <DialogTitle className="font-bold">{title}</DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-3 gap-3 max-h-[50vh] overflow-y-auto p-1">
                {overlays.length === 0 ? (
                  <p className="text-sm font-semibold text-muted-foreground col-span-3 py-12 text-center"><T>No overlay available. Add one in</T> <Link href="/media/overlays" className="text-primary underline"><T>Media → Overlays</T></Link></p>
                ) : (
                  overlays.map(o => (
                    <div key={o.id} className="cursor-pointer rounded-xl border border-border/40 hover:border-primary hover:ring-2 hover:ring-primary/20 transition p-2 text-center bg-card" onClick={() => { onSelect(o.storageKey); setIsOpen(false) }}>
                      <div className="aspect-square bg-muted/30 rounded-lg mb-2 flex items-center justify-center overflow-hidden border border-border/20">
                        {o.storageKey.match(/\.(mp4|webm|mov|ogg|avi|mkv)$/i) ? (
                          <video src={apiUrl(`/api/media/serve?file=${encodeURIComponent(o.storageKey)}`)} className="w-full h-full object-cover" muted loop autoPlay playsInline />
                        ) : (
                          <img src={apiUrl(`/api/media/serve?file=${encodeURIComponent(o.storageKey)}`)} alt={o.name} className="w-full h-full object-cover" loading="lazy" />
                        )}
                      </div>
                      <p className="text-xs font-bold text-foreground truncate">{o.name}</p>
                    </div>
                  ))
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    )
  }

  const renderMusicSelector = (
    musicFile: string,
    onSelect: (val: string) => void,
    onClear: () => void
  ) => {
    const isPlaying = playingSong === musicFile && musicFile !== "random" && musicFile !== ""
    const selectedSong = songs.find(s => s.storageKey === musicFile)

    if (!musicFile) {
      return (
        <div className="space-y-1.5 w-full">
          <Label className="text-xs font-semibold text-muted-foreground"><T>Select the music</T></Label>
          <Select
            value=""
            onValueChange={val => onSelect(val || "")}
          >
            <SelectTrigger className="w-full bg-white/50 dark:bg-zinc-950/50 border-border/40 rounded-xl h-10 text-sm font-medium">
              <SelectValue placeholder={t("Choose a soundtrack...")} />
            </SelectTrigger>
            <SelectContent className="max-h-[200px] rounded-xl border-border/40">
              <SelectItem value="random" className="text-sm py-2.5 font-medium"><T>🎲 Random pick</T></SelectItem>
              {songs.map(s => (
                <SelectItem key={s.storageKey} value={s.storageKey} className="text-sm py-2.5 font-medium">🎵 {s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )
    }

    return (
      <div className="space-y-1.5 w-full">
        <Label className="text-xs font-semibold text-muted-foreground"><T>Selected soundtrack</T></Label>
        <div className="flex items-center gap-3 p-2 bg-zinc-50 dark:bg-zinc-950/20 border border-border/40 rounded-xl">
          <div className="w-10 h-10 rounded-lg bg-violet-500/10 dark:bg-violet-500/20 flex items-center justify-center shrink-0">
            <Music className="w-5 h-5 text-violet-500" />
          </div>
          
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-foreground truncate">
              {musicFile === "random" ? t("🎲 Random pick") : (selectedSong?.name || musicFile.split('/').pop())}
            </p>
            <p className="text-xs text-muted-foreground font-semibold">
              {musicFile === "random" ? "Random song from the library" : "Miniplayer available for testing"}
            </p>
          </div>

          {musicFile !== "random" && (
            <Button
              variant="ghost"
              size="icon"
              type="button"
              className="w-8 h-8 rounded-lg shrink-0 text-primary hover:bg-primary/10"
              onClick={() => togglePlaySong(musicFile)}
            >
              {isPlaying ? (
                <span className="flex gap-0.5 items-end justify-center h-3.5 w-3.5">
                  <span className="w-0.5 bg-primary animate-[bounce_0.8s_infinite_100ms] h-full" />
                  <span className="w-0.5 bg-primary animate-[bounce_0.8s_infinite_300ms] h-1/2" />
                  <span className="w-0.5 bg-primary animate-[bounce_0.8s_infinite_200ms] h-3/4" />
                </span>
              ) : (
                <svg className="w-4 h-4 fill-current text-primary" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
              )}
            </Button>
          )}

          <Button 
            variant="ghost" 
            size="icon"
            type="button"
            className="w-8 h-8 rounded-lg shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10" 
            onClick={() => { stopAudio(); onClear(); }}
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    )
  }

  useEffect(() => {
    api("/api/platforms").then(r => r.json()).then((data: Array<{ platform: string; enabled: boolean; config: string }>) => {
      const map: Record<string, PlatformData> = {}
      for (const p of data) {
        let cfg: Record<string, unknown> = {}
        try { cfg = JSON.parse(p.config || "{}") } catch { }
        const defaultPrompt = p.platform === "instagram" ? "REGRAS OBRIGATÓRIAS para este post do Instagram:\n1. No campo 'cta', coloque EXATAMENTE este texto (sem alterar nada): 'Comenta EU QUERO que envio o link! Link para nosso grupo VIP do WhatsApp e Telegram na bio!'\n2. No campo 'hashtags', gere de 8 a 12 hashtags relevantes ao produto, separadas por espaço, começando com #. Inclua hashtags de promoção (#achadinhos, #ofertadodia, #shopee) e hashtags específicas do produto." : ""
        
        let strategy: "video_first" | "video_or_image" | "image_only" = "video_or_image"
        if (cfg.mediaStrategy) {
          strategy = cfg.mediaStrategy as any
        } else if (cfg.convertVideo === true) {
          strategy = "video_first"
        } else {
          strategy = "video_or_image"
        }

        map[p.platform] = { 
          enabled: p.enabled, 
          storiesEnabled: cfg.storiesEnabled !== false, 
          mediaStrategy: strategy,
          convertVideo: cfg.convertVideo === true, 
          convertExistingVideo: cfg.convertExistingVideo === true, 
          musicEnabled: cfg.musicEnabled === true, 
          musicFile: (cfg.musicFile as string) || "", 
          musicOnlyIfNoSound: cfg.musicOnlyIfNoSound === true, 
          overlayImage: (cfg.overlayImage as string) || "", 
          imageOverlayImage: (cfg.imageOverlayImage as string) || "", 
          existingOverlayImage: (cfg.existingOverlayImage as string) || "", 
          storyOverlayImage: (cfg.storyOverlayImage as string) || "", 
          customPrompt: (cfg.customPrompt as string) || defaultPrompt, 
          videoAspect: (cfg.videoAspect as PlatformData["videoAspect"]) || "original", 
          existingVideoAspect: (cfg.existingVideoAspect as PlatformData["existingVideoAspect"]) || "original", 
          fields: (cfg.fields as Record<string, string>) || {},
          storyMusicEnabled: cfg.storyMusicEnabled === true,
          storyMusicFile: (cfg.storyMusicFile as string) || "",
          storyMusicOnlyIfNoSound: cfg.storyMusicOnlyIfNoSound === true
        }
      }
      for (const key of Object.keys(platformDefs)) {
        if (!map[key]) {
          const defaultPrompt = key === "instagram" ? "Comenta EU QUERO que envio o link! Link para nosso grupo VIP do WhatsApp e Telegram na bio! E coloque hashtags relativas ao produto, promoções e achadinhos." : ""
          map[key] = { ...defaultPlatformData, customPrompt: defaultPrompt }
        }
      }
      setPlatforms(map)
    }).catch(() => toast.error("Erro ao carregar plataformas")).finally(() => setLoading(false))
  }, [])

  const updateField = (p: string, f: string, v: string) => setPlatforms(prev => ({ ...prev, [p]: { ...(prev[p] || defaultPlatformData), fields: { ...(prev[p]?.fields || {}), [f]: v } } }))
  const toggleReveal = (k: string) => setRevealed(prev => ({ ...prev, [k]: !prev[k] }))

  const savePlatform = async (key: string) => {
    setSaving(key); const p = platforms[key]; if (!p) return
    const config = { fields: p.fields, storiesEnabled: p.storiesEnabled, mediaStrategy: p.mediaStrategy, convertVideo: p.convertVideo, convertExistingVideo: p.convertExistingVideo, musicEnabled: p.musicEnabled, musicFile: p.musicFile, musicOnlyIfNoSound: p.musicOnlyIfNoSound, overlayImage: p.overlayImage, imageOverlayImage: p.imageOverlayImage, existingOverlayImage: p.existingOverlayImage, storyOverlayImage: p.storyOverlayImage, customPrompt: p.customPrompt, videoAspect: p.videoAspect, existingVideoAspect: p.existingVideoAspect, storyMusicEnabled: p.storyMusicEnabled, storyMusicFile: p.storyMusicFile, storyMusicOnlyIfNoSound: p.storyMusicOnlyIfNoSound }
    try {
      const res = await api("/api/platforms/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: key, enabled: p.enabled, config }) })
      if (!res.ok) throw new Error((await res.json()).error)
      toast.success(`${platformDefs[key]?.label}: salvo`)
    } catch (e: unknown) { toast.error(`Erro: ${e instanceof Error ? e.message : "Desconhecido"}`) }
    finally { setSaving(null) }
  }

  const testPlatform = async (key: string) => {
    setTesting(key)
    try {
      const res = await api("/api/test/platform", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platform: key }) })
      const data = await res.json()
      if (res.ok) toast.success(data.ok ? data.message : `${key}: ${t("Connection established!")}`); else toast.error(data.message || `${key}: Falha na conexão`)
    } catch { toast.error("Erro ao testar") }
    finally { setTesting(null) }
  }

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center space-y-3 border border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider"><T>Loading channels...</T></div>
      </div>
    )
  }

  return (
    <div className="flex flex-col md:flex-row gap-6 items-start">
      {/* Coluna de Abas */}
      <div className="w-full md:w-72 shrink-0 flex md:flex-col gap-2 overflow-x-auto md:overflow-x-visible pb-2 md:pb-0 scrollbar-none">
        {Object.entries(platformDefs).map(([key, def]) => {
          const p = platforms[key] || defaultPlatformData
          const isActive = activeTab === key
          
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={cn(
                "flex items-center gap-3 w-full p-3.5 rounded-2xl border transition-all duration-300 text-left shrink-0 cursor-pointer select-none",
                isActive 
                  ? "bg-primary/[0.06] dark:bg-primary/[0.09] border-primary/30 shadow-xs" 
                  : "bg-card/45 hover:bg-card/75 border-border/40 hover:border-border/80"
              )}
            >
              <div 
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs border border-border/20 transition-all duration-300" 
                style={{ 
                  backgroundColor: isActive ? `${def.color}25` : `${def.color}15`, 
                  color: def.color,
                  borderColor: isActive ? `${def.color}40` : undefined
                }}
              >
                <PlatformIcon name={key} size={20} />
              </div>
              
              <div className="flex-1 min-w-0 pr-1">
                <h4 className={cn("font-bold text-sm truncate transition-colors", isActive ? "text-foreground" : "text-muted-foreground")}>
                  {t(def.label)}
                </h4>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className={cn(
                    "w-1.5 h-1.5 rounded-full transition-all duration-300", 
                    p.enabled 
                      ? "bg-emerald-500 shadow-emerald-500/25 shadow-sm animate-pulse" 
                      : "bg-red-500 shadow-red-500/25 shadow-sm"
                  )} />
                  <span className="text-xs uppercase font-bold text-muted-foreground/80 tracking-wider">
                    {p.enabled ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Coluna de Configuração */}
      {(() => {
        const key = activeTab
        const def = platformDefs[key]
        if (!def) return null
        const p = platforms[key] || defaultPlatformData
        const rk = key
        
        return (
          <Card className="flex-1 w-full shadow-xs border-border/40 bg-card/45 backdrop-blur-md overflow-hidden rounded-2xl transition-all duration-300">
            {/* Header da Plataforma Selecionada */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 border-b border-border/40 bg-muted/10">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm border border-border/30" style={{ backgroundColor: `${def.color}15`, color: def.color }}>
                  <PlatformIcon name={key} size={24} />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-foreground flex items-center gap-2">
                    <T>Configuration for</T> {t(def.label)}
                  </h3>
                  <p className="text-xs text-muted-foreground font-semibold mt-0.5">
                    {p.enabled ? "Active channel for publishing" : "Inactive channel, ignored by the publisher"}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2.5 bg-background/50 dark:bg-zinc-950/20 px-3.5 py-2 rounded-xl border border-border/30 w-fit">
                <span className="text-xs font-bold text-foreground"><T>Platform status</T></span>
                <Switch 
                  checked={p.enabled} 
                  onCheckedChange={async (checked) => { 
                    setPlatforms(prev => ({ ...prev, [key]: { ...(prev[key] || defaultPlatformData), enabled: checked } })); 
                    await api("/api/platforms/save", { 
                      method: "POST", 
                      headers: { "Content-Type": "application/json" }, 
                      body: JSON.stringify({ platform: key, enabled: checked, config: { fields: p.fields, storiesEnabled: p.storiesEnabled, mediaStrategy: p.mediaStrategy, convertVideo: p.convertVideo, convertExistingVideo: p.convertExistingVideo, musicEnabled: p.musicEnabled, musicFile: p.musicFile, musicOnlyIfNoSound: p.musicOnlyIfNoSound, overlayImage: p.overlayImage, imageOverlayImage: p.imageOverlayImage, existingOverlayImage: p.existingOverlayImage, storyOverlayImage: p.storyOverlayImage, customPrompt: p.customPrompt, videoAspect: p.videoAspect, existingVideoAspect: p.existingVideoAspect, storyMusicEnabled: p.storyMusicEnabled, storyMusicFile: p.storyMusicFile, storyMusicOnlyIfNoSound: p.storyMusicOnlyIfNoSound } }) 
                    }).catch(() => toast.error(t("Failed to save status"))) 
                  }} 
                />
              </div>
            </div>

            <div className="p-5 space-y-6">
              {/* Connection Parameters */}
              <div className="space-y-4">
                <h5 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-primary" />
                  <T>Connection parameters</T>
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {def.fields.map(field => {
                    const rk = `${key}.${field.key}`
                    return (
                      <div key={field.key} className="space-y-1.5">
                        <Label className="text-xs font-semibold">{t(field.label)}</Label>
                        <div className="relative">
                          <Input 
                            type={field.isSecret && !revealed[rk] ? "password" : "text"} 
                            value={p.fields[field.key] || ""} 
                            onChange={e => updateField(key, field.key, e.target.value)} 
                            placeholder={field.placeholder || t("Enter the value")} 
                            className="bg-white/50 dark:bg-zinc-950/50 pr-10 rounded-xl h-10 border-border/40 text-sm font-medium" 
                            autoComplete="off" 
                          />
                          {field.isSecret && (
                            <button 
                              type="button" 
                              onClick={() => toggleReveal(rk)} 
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                            >
                              {revealed[rk] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                  {key === "tiktok" && (
                    <div className="sm:col-span-2 flex justify-start pt-2">
                      <Button
                        type="button"
                        onClick={() => {
                          const clientKey = p.fields.client_key || ""
                          const clientSecret = p.fields.client_secret || ""
                          if (!clientKey || !clientSecret) {
                            toast.error(
                              lang === "en"
                                ? "Please fill in the Client Key and Client Secret and save settings before connecting."
                                : t("Please fill in Client Key and Client Secret and save the settings before connecting.")
                            )
                            return
                          }
                          window.location.href = "/api/auth/tiktok/login"
                        }}
                        className="rounded-xl font-bold gap-2 text-xs h-10 px-4 bg-[#FE2C55] hover:bg-[#E0244C] text-white"
                      >
                        <Globe className="w-4 h-4" />
                        {lang === "en" ? "Connect TikTok Account (OAuth)" : "Conectar Conta do TikTok (OAuth)"}
                      </Button>
                    </div>
                  )}
                  {key === "instagram" && (
                    <div className="sm:col-span-2 flex justify-start pt-2">
                      <Button
                        type="button"
                        onClick={() => { window.location.href = "/api/instagram/connect" }}
                        className="rounded-xl font-bold gap-2 text-xs h-10 px-4 bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] text-white hover:opacity-90"
                      >
                        <Globe className="w-4 h-4" />
                        {lang === "en" ? "Connect Instagram Account (OAuth)" : "Conectar Conta do Instagram (OAuth)"}
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {key === "instagram" && (
                <div className="py-2 border-t border-border/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-bold">Instagram Stories</Label>
                      <p className="text-xs text-muted-foreground font-medium"><T>Enable Story posting with a simulated link sticker</T></p>
                    </div>
                    <Switch checked={p.storiesEnabled !== false} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], storiesEnabled: v } }))} />
                  </div>
                  {p.storiesEnabled !== false && (
                    <div className="pl-4 border-l-2 border-primary space-y-3.5 pt-1">
                      {renderOverlaySelector(
                        "Story Overlay (Exclusive)",
                        p.storyOverlayImage,
                        (val) => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], storyOverlayImage: val } })),
                        () => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], storyOverlayImage: "" } })),
                        storyOverlayModal === key,
                        (open) => setStoryOverlayModal(open ? key : null),
                        "Select Story Overlay"
                      )}

                      <div className="text-xs text-zinc-500 font-semibold flex items-center gap-1.5 bg-zinc-50 dark:bg-zinc-950/20 p-2 rounded-lg border border-border/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                        <T>Note: Story video is always generated in 9:16 (vertical).</T>
                      </div>

                      <div className="flex items-center justify-between mt-1">
                        <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                          <Music className="w-3.5 h-3.5 text-violet-500" />
                          <T>Add background music to the Story</T>
                        </Label>
                        <Switch 
                          checked={p.storyMusicEnabled === true} 
                          onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], storyMusicEnabled: v } }))} 
                        />
                      </div>

                      {p.storyMusicEnabled === true && (
                        <div className="space-y-3.5 pl-2 border-l border-border/60">
                          {renderMusicSelector(
                            p.storyMusicFile || "",
                            (val) => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], storyMusicFile: val } })),
                            () => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], storyMusicFile: "" } }))
                          )}
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-xs text-muted-foreground font-bold"><T>Merge only if the original video has no sound</T></span>
                            <Switch checked={p.storyMusicOnlyIfNoSound === true} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], storyMusicOnlyIfNoSound: v } }))} />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Custom system prompt prompt */}
              <div className="pt-3 border-t border-border/30">
                <details className="group">
                  <summary className="cursor-pointer text-xs font-extrabold uppercase tracking-wider text-muted-foreground/80 hover:text-foreground flex items-center gap-1.5 select-none">
                    <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Prompt de Copy Customizado
                  </summary>
                  <div className="mt-3">
                    <Textarea 
                      className="min-h-[80px] text-sm bg-white/50 dark:bg-zinc-950/50 rounded-xl border-border/40 font-medium" 
                      value={p.customPrompt} 
                      onChange={e => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], customPrompt: e.target.value } }))} 
                      placeholder="Deixe vazio para usar o system prompt global..." 
                    />
                  </div>
                </details>
              </div>

              {/* Media Sync & Processing */}
              <div className="pt-4 border-t border-border/30 space-y-4">
                <h5 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground/80 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-primary" />
                  <T>Media processing</T>
                </h5>

                {/* Strategy Selector */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-foreground"><T>Media strategy (publishing flow)</T></Label>
                  <Select 
                    value={p.mediaStrategy === "image_only" ? "image_only" : "video_and_image"} 
                    onValueChange={v => {
                      setPlatforms(prev => {
                        const current = prev[key] || defaultPlatformData
                        if (v === "image_only") {
                          return {
                            ...prev,
                            [key]: {
                              ...current,
                              mediaStrategy: "image_only",
                              convertVideo: false,
                              convertExistingVideo: false
                            }
                          }
                        } else {
                          return {
                            ...prev,
                            [key]: {
                              ...current,
                              mediaStrategy: current.convertVideo ? "video_first" : "video_or_image",
                              convertExistingVideo: true
                            }
                          }
                        }
                      })
                    }}
                  >
                    <SelectTrigger className="w-full bg-white/50 dark:bg-zinc-950/50 border-border/40 rounded-xl h-10 text-sm font-medium">
                      <SelectValue>
                        {(p.mediaStrategy === "image_only" ? "image_only" : "video_and_image") === "image_only" 
                          ? "🖼️ Apenas Imagens Estáticas (Ignora vídeo)" 
                          : "🎥 🖼️ Vídeo e Imagem (Prioridade: Vídeo do Anúncio)"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-border/40 font-medium">
                      <SelectItem value="video_and_image" className="text-sm py-2.5 font-medium">
                        🎥 🖼️ Vídeo e Imagem (Prioridade: Vídeo do Anúncio)
                      </SelectItem>
                      <SelectItem value="image_only" className="text-sm py-2.5 font-medium">
                        🖼️ Apenas Imagens Estáticas (Ignora vídeo)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground font-medium">
                    {p.mediaStrategy !== "image_only" 
                      ? "Tenta capturar o vídeo existente do anúncio da Shopee. Se não houver, cai na opção de fallback configurada abaixo." 
                      : "Ignora o vídeo do anúncio e publica sempre imagens estáticas."}
                  </p>
                </div>

                {/* Configurações para Vídeo e Imagem */}
                {p.mediaStrategy !== "image_only" && (
                  <div className="space-y-4">
                    {/* Section: Vídeo Existente do Anúncio (Se Existir) */}
                    <div className="pl-4 border-l-2 border-amber-500 space-y-3.5 pt-1 mt-2">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <span className="text-xs font-bold flex items-center gap-1.5 text-amber-600 dark:text-amber-500">
                            <PenTool className="w-3.5 h-3.5" />
                            <T>Existing ad video</T>
                          </span>
                          <p className="text-xs text-muted-foreground font-medium"><T>Edit properties when the ad has a video</T></p>
                        </div>
                        <Switch 
                          checked={p.convertExistingVideo} 
                          onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], convertExistingVideo: v } }))} 
                        />
                      </div>

                      {p.convertExistingVideo && (
                        <div className="pl-4 border-l border-border space-y-3">
                          {/* Aspect Ratio */}
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-muted-foreground"><T>Aspect ratio</T></Label>
                            <Select value={p.existingVideoAspect} onValueChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], existingVideoAspect: v as PlatformData["existingVideoAspect"] } }))}>
                              <SelectTrigger className="w-full bg-white/50 dark:bg-zinc-950/50 border-border/40 rounded-xl h-10 text-sm font-medium">
                                <SelectValue>
                                  {p.existingVideoAspect === "original" ? "Original (unchanged)" :
                                   p.existingVideoAspect === "9:16" ? "9:16 — Reels / TikTok / Shorts" :
                                   p.existingVideoAspect === "1:1" ? "1:1 — Square Feed" :
                                   p.existingVideoAspect === "4:5" ? "4:5 — Portrait Feed" : (p.existingVideoAspect || "Original (unchanged)")}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent className="rounded-xl border-border/40 font-medium">
                                <SelectItem value="original" className="text-sm py-2.5 font-medium"><T>Original (no changes)</T></SelectItem>
                                <SelectItem value="9:16" className="text-sm py-2.5 font-medium">9:16 — Reels / TikTok / Shorts</SelectItem>
                                <SelectItem value="1:1" className="text-sm py-2.5 font-medium">1:1 — Feed Quadrado</SelectItem>
                                <SelectItem value="4:5" className="text-sm py-2.5 font-medium">4:5 — Feed Retrato</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          {/* Music */}
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                              <Music className="w-3.5 h-3.5 text-violet-500" />
                              <T>Add background music</T>
                            </Label>
                            <Switch checked={p.musicEnabled} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicEnabled: v } }))} />
                          </div>

                          {p.musicEnabled && (
                            <div className="space-y-3.5 pl-2 border-l border-border/60">
                              {renderMusicSelector(
                                p.musicFile,
                                (val) => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicFile: val } })),
                                () => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicFile: "" } }))
                              )}
                              <div className="flex items-center justify-between mt-1">
                                <span className="text-xs text-muted-foreground font-bold"><T>Merge only if the original video has no sound</T></span>
                                <Switch checked={p.musicOnlyIfNoSound} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicOnlyIfNoSound: v } }))} />
                              </div>
                            </div>
                          )}

                          {/* Overlay */}
                          {renderOverlaySelector(
                            "Price Overlay Banner (Existing Video)",
                            p.existingOverlayImage,
                            (val) => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], existingOverlayImage: val } })),
                            () => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], existingOverlayImage: "" } })),
                            existingOverlayModal === key,
                            (open) => setExistingOverlayModal(open ? key : null),
                            "Select Existing Video Overlay"
                          )}
                        </div>
                      )}
                    </div>

                    {/* Section: Se Não Houver Vídeo no Anúncio (Fallback) */}
                    <div className="pl-4 border-l-2 border-emerald-500 space-y-3.5 pt-1 mt-2">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <span className="text-xs font-bold flex items-center gap-1.5 text-emerald-600 dark:text-emerald-500">
                            <Video className="w-3.5 h-3.5" />
                            <T>When the ad has no video</T>
                          </span>
                          <p className="text-xs text-muted-foreground font-medium"><T>Create a video slideshow from the images</T></p>
                        </div>
                        <Switch 
                          checked={p.convertVideo} 
                          onCheckedChange={v => {
                            setPlatforms(prev => ({ 
                              ...prev, 
                              [key]: { 
                                ...prev[key], 
                                convertVideo: v,
                                mediaStrategy: v ? "video_first" : "video_or_image"
                              } 
                            }))
                          }} 
                        />
                      </div>

                      {p.convertVideo ? (
                        // Configurações do Slideshow
                        <div className="pl-4 border-l border-border space-y-3">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-semibold text-muted-foreground"><T>Aspect ratio</T></Label>
                            <Select value={p.videoAspect} onValueChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], videoAspect: v as PlatformData["videoAspect"] } }))}>
                              <SelectTrigger className="w-full bg-white/50 dark:bg-zinc-950/50 border-border/40 rounded-xl h-10 text-sm font-medium">
                                <SelectValue>
                                  {p.videoAspect === "original" ? "Original (unchanged)" :
                                   p.videoAspect === "9:16" ? "9:16 — Reels / TikTok / Shorts" :
                                   p.videoAspect === "1:1" ? "1:1 — Square Feed" :
                                   p.videoAspect === "4:5" ? "4:5 — Portrait Feed" : (p.videoAspect || "Original (unchanged)")}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent className="rounded-xl border-border/40 font-medium">
                                <SelectItem value="original" className="text-sm py-2.5 font-medium"><T>Original (no changes)</T></SelectItem>
                                <SelectItem value="9:16" className="text-sm py-2.5 font-medium">9:16 — Reels / TikTok / Shorts</SelectItem>
                                <SelectItem value="1:1" className="text-sm py-2.5 font-medium">1:1 — Feed Quadrado</SelectItem>
                                <SelectItem value="4:5" className="text-sm py-2.5 font-medium">4:5 — Feed Retrato</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                              <Music className="w-3.5 h-3.5 text-violet-500" />
                              <T>Add background music</T>
                            </Label>
                            <Switch checked={p.musicEnabled} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicEnabled: v } }))} />
                          </div>

                          {p.musicEnabled && (
                            <div className="space-y-3.5 pl-2 border-l border-border/60">
                              {renderMusicSelector(
                                p.musicFile,
                                (val) => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicFile: val } })),
                                () => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicFile: "" } }))
                              )}
                            </div>
                          )}

                          {renderOverlaySelector(
                            "Banner Overlay de Preço (Slideshow)",
                            p.overlayImage,
                            (val) => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], overlayImage: val } })),
                            () => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], overlayImage: "" } })),
                            slideshowOverlayModal === key,
                            (open) => setSlideshowOverlayModal(open ? key : null),
                            "Selecionar Overlay do Slideshow"
                          )}
                        </div>
                      ) : (
                        // Fallback Imagens Estáticas
                        <div className="pl-4 border-l border-border space-y-3">
                          {renderOverlaySelector(
                            "Overlay/Watermark for Static Images (Fallback)",
                            p.imageOverlayImage,
                            (val) => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], imageOverlayImage: val } })),
                            () => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], imageOverlayImage: "" } })),
                            imageOverlayModal === key,
                            (open) => setImageOverlayModal(open ? key : null),
                            "Selecionar Overlay para Imagens"
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Configurações para Apenas Imagem */}
                {p.mediaStrategy === "image_only" && (
                  <div className="pl-4 border-l-2 border-sky-500 space-y-3.5 pt-1 mt-2">
                    <div className="space-y-2">
                      {renderOverlaySelector(
                        "Overlay/Watermark for Static Images",
                        p.imageOverlayImage,
                        (val) => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], imageOverlayImage: val } })),
                        () => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], imageOverlayImage: "" } })),
                        imageOverlayModal === key,
                        (open) => setImageOverlayModal(open ? key : null),
                        "Selecionar Overlay para Imagens"
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Save and test buttons */}
              <div className="flex gap-2.5 pt-3.5 border-t border-border/30">
                <Button onClick={() => savePlatform(key)} disabled={saving === key} className="rounded-xl font-bold px-5">
                  <Save className="w-4 h-4 mr-2" />
                  {saving === key 
                    ? (lang === "en" ? "Saving..." : "Salvando...") 
                    : (lang === "en" ? "Save Settings" : "Salvar Configurações")}
                </Button>
                <Button variant="outline" onClick={() => testPlatform(key)} disabled={testing === key} className="rounded-xl font-bold px-5">
                  {testing === key ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <TestTube className="w-4 h-4 mr-2 text-primary" />
                  )}
                  {lang === "en" ? "Test Connection" : "Testar Conexão"}
                </Button>
              </div>
            </div>
          </Card>
        )
      })()}
    </div>
  )
}
