"use client"

import { useState, useRef, useEffect } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { 
  Send, 
  Loader2, 
  Check, 
  X, 
  Clock, 
  Sparkles, 
  Link2, 
  Eye, 
  ShoppingBag
} from "lucide-react"
import PlatformIcon from "@/components/platform-icon"
import { T, useT } from "@/components/ui/t"
import { api } from "@/lib/api"
import { useConfirmModal } from "@/components/ui/confirm-modal"
import { TikTokConfirm, type TikTokOptions } from "./tiktok-confirm"

const platformColors: Record<string, string> = {
  whatsapp: "#25D366", 
  facebook: "#1877F2", 
  instagram: "#E4405F",
  telegram: "#0088CC", 
  tiktok: "#000000", 
  pinterest: "#BD081C", 
  "youtube-shorts": "#FF0000",
}

interface PlatformStatus {
  platform: string
  status: "running" | "success" | "failed"
  errorMessage?: string
}

interface PreviewData {
  productName: string
  price: number
  imageUrl: string
  images: string[]
  shortLink: string
  copyResult: {
    intro: string
    beneficios: string
    cta: string
    hashtags: string
  }
}

export function PublishInput() {
  const [loading, setLoading] = useState(false)
  const [platforms, setPlatforms] = useState<PlatformStatus[]>([])
  const [done, setDone] = useState(false)
  const [tiktokUrl, setTiktokUrl] = useState<string | null>(null)
  const t = useT()
  
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { confirm, Modal } = useConfirmModal()

  useEffect(() => {
    return () => { 
      if (pollRef.current) clearInterval(pollRef.current) 
    }
  }, [])

  const handlePublish = async () => {
    let currentUrl = inputRef.current?.value?.trim() || ""
    if (!currentUrl || loading) return

    // Auto-prepend protocol if missing (important for Zod URL validation)
    if (!/^https?:\/\//i.test(currentUrl)) {
      currentUrl = "https://" + currentUrl
      if (inputRef.current) {
        inputRef.current.value = currentUrl
      }
    }

    // TikTok exige confirmação do criador antes de publicar (diretrizes do Direct Post).
    // Se a conta estiver conectada, abre a tela de revisão; senão segue direto.
    try {
      const infoRes = await api("/api/tiktok/creator-info")
      if (infoRes.ok) {
        const info = await infoRes.json()
        if (info?.connected) {
          setTiktokUrl(currentUrl)
          return
        }
      }
    } catch {}

    await runPublish(currentUrl)
  }

  const runPublish = async (currentUrl: string, tiktok?: TikTokOptions) => {
    setLoading(true)
    setPlatforms([])
    setDone(false)

    try {
      const res = await api("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tiktok ? { url: currentUrl, tiktok } : { url: currentUrl }),
      })
      
      let data: any = {}
      const contentType = res.headers.get("content-type")
      if (contentType && contentType.includes("application/json")) {
        data = await res.json()
      } else {
        const text = await res.text()
        data = { error: `${t("Server error")} (${res.status}): ${text.substring(0, 100)}` }
      }

      if (!res.ok) { 
        await confirm(data.error || t("Failed to start publishing"), { type: "error" })
        setLoading(false)
        return 
      }

      const executionId = data.id

      // Poll para verificar o status
      pollRef.current = setInterval(async () => {
        try {
          const statusRes = await api(`/api/execute?id=${executionId}`)
          if (!statusRes.ok) {
            // Se falhar o polling, para e avisa
            clearInterval(pollRef.current!)
            pollRef.current = null
            setLoading(false)
            await confirm(`${t("Failed to get status")} (${statusRes.status})`, { type: "error" })
            return
          }

          const exec = await statusRes.json()
          const results = (exec.results || []) as Array<{
            platform: string; status: string; errorMessage?: string
          }>

          setPlatforms(results.map((r) => ({
            platform: r.platform,
            status: r.status as PlatformStatus["status"],
            errorMessage: r.errorMessage,
          })))

          if (exec.status !== "running") {
            clearInterval(pollRef.current!)
            pollRef.current = null
            setLoading(false)
            setDone(true)
            // Publicação terminou: limpa o campo para o próximo link
            if (inputRef.current) inputRef.current.value = ""
          }
        } catch (pollErr: any) {
          console.error("Erro no polling de status:", pollErr)
        }
      }, 1000)
    } catch (err: any) {
      console.error("[PublishInput error]", err)
      await confirm(`${t("Request failed")}: ${err.message || err}`, { type: "error" })
      setLoading(false)
    }
  }

  const getLabel = (name: string) => {
    const labels: Record<string, string> = {
      whatsapp: "WhatsApp", 
      facebook: "Facebook", 
      instagram: "Instagram",
      telegram: "Telegram", 
      tiktok: "TikTok", 
      pinterest: "Pinterest", 
      "youtube-shorts": "YouTube Shorts",
    }
    return labels[name] || name
  }

  // Estatísticas de progresso
  const total = platforms.length
  const completed = platforms.filter((p) => p.status === "success" || p.status === "failed").length
  const progressPercent = total > 0 ? Math.round((completed / total) * 100) : 0

  return (
    <div className="space-y-5">
      <Modal />
      {tiktokUrl && (
        <TikTokConfirm
          productUrl={tiktokUrl}
          onCancel={() => setTiktokUrl(null)}
          onConfirm={(options) => {
            const url = tiktokUrl
            setTiktokUrl(null)
            if (url) runPublish(url, options)
          }}
        />
      )}
      
      {/* SaaS Editor-Like Input Box */}
      <div className="relative group rounded-2xl border border-border/40 bg-muted/15 dark:bg-zinc-950/20 p-2.5 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary/50 transition-all duration-300 shadow-inner">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 px-3 py-1">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Link2 className="w-5 h-5 text-muted-foreground group-focus-within:text-primary transition-colors shrink-0" />
            <input
              ref={inputRef}
              type="text"
              inputMode="url"
              placeholder={t("Paste the Shopee product URL here...")}
              className="flex-1 min-w-0 bg-transparent border-0 p-0 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-0 text-foreground"
              onKeyDown={(e) => e.key === "Enter" && handlePublish()}
              disabled={loading}
            />
          </div>
          <Button 
            size="sm" 
            className="rounded-xl font-semibold px-4 shadow-sm shadow-primary/20 hover:shadow-md transition-all shrink-0 flex items-center justify-center gap-1.5 w-full sm:w-auto" 
            onClick={handlePublish} 
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span><T>Publishing</T></span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span><T>Publish</T></span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Animated Platforms Status Stepper */}
      {platforms.length > 0 && (
        <Card className="shadow-lg border-border/40 bg-card/70 backdrop-blur-md overflow-hidden transition-all duration-500 animate-in fade-in slide-in-from-bottom-2">
          {/* Progress Bar Header */}
          <div className="relative w-full h-1 bg-muted">
            <div 
              className="absolute left-0 top-0 h-full bg-gradient-to-r from-primary to-orange-500 transition-all duration-500 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <CardContent className="p-5 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {done ? (
                  <div className="w-5 h-5 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                ) : (
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                )}
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  {done ? t("Publishing Finished") : t("Processing Channels")}
                </span>
              </div>
              <span className="text-xs font-bold text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-full">
                {completed}/{total} {t("Completed")}
              </span>
            </div>

            {/* Stepper Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {platforms.map((p) => {
                const color = platformColors[p.platform] || "#888"
                const isRunning = p.status === "running"
                const isSuccess = p.status === "success"
                const isFailed = p.status === "failed"

                return (
                  <div 
                    key={p.platform} 
                    className={`relative flex items-center gap-3.5 p-3 rounded-xl border transition-all duration-300 ${
                      isSuccess 
                        ? "bg-emerald-500/5 border-emerald-500/20" 
                        : isFailed 
                        ? "bg-red-500/5 border-red-500/20" 
                        : isRunning 
                        ? "bg-primary/5 border-primary/20" 
                        : "bg-muted/10 border-border/30"
                    }`}
                  >
                    {/* Platform Icon with Pulse Effects */}
                    <div className="relative shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-background border border-border/30">
                      {isRunning && (
                        <span 
                          className="absolute inset-0 rounded-xl animate-ping opacity-25" 
                          style={{ backgroundColor: color }}
                        />
                      )}
                      <div 
                        className="w-8 h-8 rounded-lg flex items-center justify-center"
                        style={{ 
                          backgroundColor: `${color}12`, 
                          color: color 
                        }}
                      >
                        <PlatformIcon name={p.platform} size={18} />
                      </div>

                      {/* Small Status Badge Indicator */}
                      <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-background shadow-sm">
                        {isSuccess ? (
                          <span className="flex h-full w-full items-center justify-center rounded-full bg-emerald-500 text-white">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        ) : isFailed ? (
                          <span className="flex h-full w-full items-center justify-center rounded-full bg-red-500 text-white">
                            <X className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        ) : isRunning ? (
                          <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary"></span>
                          </span>
                        ) : (
                          <span className="flex h-full w-full items-center justify-center rounded-full bg-zinc-400 text-white">
                            <Clock className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </span>
                    </div>

                    {/* Platform details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-sm font-semibold truncate text-foreground">
                          {getLabel(p.platform)}
                        </span>
                      </div>
                      <p className={`text-xs mt-0.5 truncate ${
                        isSuccess 
                          ? "text-emerald-600 dark:text-emerald-400 font-medium" 
                          : isFailed 
                          ? "text-red-500 font-medium" 
                          : isRunning 
                          ? "text-primary animate-pulse" 
                          : "text-muted-foreground"
                      }`}>
                        {isSuccess 
                          ? t("Sent successfully") 
                          : isFailed 
                          ? p.errorMessage || t("Unknown error") 
                          : isRunning 
                          ? t("Publishing...") 
                          : t("Waiting in queue")}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Done CTA */}
            {done && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-border/40 text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <T>All media channels have been updated!</T>
                </span>
                <Link 
                  href="/executions" 
                  className="font-bold text-primary hover:underline hover:text-primary/80 transition-colors flex items-center gap-1"
                >
                  <T>View detailed report</T>
                  <span className="text-xs">➔</span>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
