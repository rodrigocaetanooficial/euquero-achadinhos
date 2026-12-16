"use client"

import { T, useT } from "@/components/ui/t"
import { useState, useEffect, useRef, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Save, Bot, Clock, Play, Send, TrendingUp, Zap, CheckCircle2, XCircle, Loader2, ExternalLink } from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"
import Link from "next/link"

interface HermesConfig {
  theme: string
  trending: string
  trending_auto: string
  start_hour: string
  end_hour: string
  interval_min: string
  interval_max: string
  jitter_min: string
  jitter_max: string
  enabled: string
}

const DEFAULTS: HermesConfig = {
  theme: "achadinhos shopee eletronicos casa beleza ofertas",
  trending: "",
  trending_auto: "false",
  start_hour: "8",
  end_hour: "22",
  interval_min: "60",
  interval_max: "75",
  jitter_min: "0",
  jitter_max: "15",
  enabled: "true",
}

export default function AutomationSettingsPage() {
  const t = useT()
  const [config, setConfig] = useState<HermesConfig>(DEFAULTS)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [lastTest, setLastTest] = useState<{
    executionId: string
    productName: string
    keyword: string
    sales: number
    price: string
    status: string
    platforms: Array<{ platform: string; status: string; errorMessage?: string | null }>
    totalPlatforms: number
    successfulPlatforms: number
  } | null>(null)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    api("/api/hermes/config").then(r => r.json()).then(data => {
      if (!data.error) {
        setConfig({
          theme: data.theme || DEFAULTS.theme,
          trending: data.trending || DEFAULTS.trending,
          trending_auto: data.trending_auto ?? DEFAULTS.trending_auto,
          start_hour: data.start_hour || DEFAULTS.start_hour,
          end_hour: data.end_hour || DEFAULTS.end_hour,
          interval_min: data.interval_min || DEFAULTS.interval_min,
          interval_max: data.interval_max || DEFAULTS.interval_max,
          jitter_min: data.jitter_min || DEFAULTS.jitter_min,
          jitter_max: data.jitter_max || DEFAULTS.jitter_max,
          enabled: data.enabled ?? DEFAULTS.enabled,
        })
      }
    }).catch(() => {}).finally(() => setLoaded(true))
  }, [])

  const update = (key: keyof HermesConfig, value: string) => {
    setConfig(prev => ({ ...prev, [key]: value }))
  }

  const pollStatus = useCallback((executionId: string) => {
    if (pollRef.current) clearInterval(pollRef.current)
    let polls = 0
    pollRef.current = setInterval(async () => {
      polls++
      if (polls > 120) { // 5 min max
        if (pollRef.current) clearInterval(pollRef.current)
        setTesting(false)
        return
      }
      try {
        const res = await fetch(`/api/hermes/status?executionId=${executionId}`, { credentials: "include" })
        const data = await res.json()
        if (!data.error) {
          setLastTest(prev => prev ? {
            ...prev,
            status: data.status,
            platforms: data.results || [],
            totalPlatforms: data.totalPlatforms || 0,
            successfulPlatforms: data.successfulPlatforms || 0,
          } : prev)
          if (data.status === "success" || data.status === "failed" || data.status === "partial") {
            if (pollRef.current) clearInterval(pollRef.current)
          }
        }
      } catch {}
    }, 2500)
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [])

  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current) }
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await fetch(`/api/hermes/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
        credentials: "include",
        signal: AbortSignal.timeout(15000),
      })
      if (res.ok) {
        toast.success(
          config.enabled === "true"
            ? "Automação ativada! O Hermes pesquisa amanhã às 07:00 (Brasília) e distribui os posts ao longo do dia."
            : t("Automation disabled. No automatic posts will be published.")
        )
      } else {
        const data = await res.json().catch(() => ({}))
        toast.error(data.error || "Erro ao salvar")
      }
    } catch (e) {
      toast.error(`Erro: ${e instanceof Error ? e.message : "desconhecido"}`)
    }
    setSaving(false)
  }

  const schedulePreview = () => {
    const startH = parseInt(config.start_hour) || 8
    const endH = parseInt(config.end_hour) || 22
    const min = parseInt(config.interval_min) || 60
    const max = parseInt(config.interval_max) || 75
    const interval = Math.round((min + max) / 2)
    const totalMinutes = (endH - startH) * 60
    const estimated = Math.floor(totalMinutes / interval)
    return `~${estimated} posts/dia | ${String(startH).padStart(2, "0")}:00 às ${String(endH).padStart(2, "0")}:00 | ~${min}-${max} min entre cada`
  }

  const handleTest = async () => {
    setTesting(true)
    setLastTest(null)
    try {
      await handleSave()
      const res = await fetch(`/api/hermes/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: config.theme, trending: config.trending }),
        credentials: "include",
        signal: AbortSignal.timeout(90000),
      })
      const data = await res.json()
      if (data.ok) {
        setLastTest({
          executionId: data.executionId,
          productName: data.productName,
          keyword: data.keyword,
          sales: data.sales,
          price: `R$ ${Number(data.price).toFixed(2).replace(".", ",")}`,
          status: "running",
          platforms: [],
          totalPlatforms: 0,
          successfulPlatforms: 0,
        })
        pollStatus(data.executionId)
        toast.success(`${data.productName} — postando...`)
      } else {
        toast.error(data.error || "Erro ao testar")
      }
    } catch (e) {
      toast.error(`Erro: ${e instanceof Error ? e.message : "desconhecido"}`)
      setTesting(false)
    }
    setTesting(false)
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Bot className="w-6 h-6 text-primary shrink-0" />
            <T>Hermes automation</T>
          </h1>
        </div>
      </div>

      {/* Enable/Disable */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base"><T>Enable daily automation</T></h3>
              <p className="text-xs text-muted-foreground mt-0.5"><T>When enabled, Hermes searches and schedules posts automatically every day at 07:00 (Brasilia time)</T></p>
            </div>
            <Switch
              checked={config.enabled === "true"}
              onCheckedChange={v => update("enabled", v ? "true" : "false")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Theme */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Send className="w-4 h-4 text-primary" />
            Categorias de Pesquisa
          </CardTitle>
          <CardDescription className="text-xs"><T>Categories Hermes searches on Shopee (one per line). Each line is an independent search for best-selling products.</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            value={config.theme}
            onChange={e => update("theme", e.target.value)}
            placeholder={`casa e cozinha
acessórios celular
beleza e cuidados
esporte e fitness
tech e gadgets`}
            className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl min-h-[80px] font-medium text-sm"
            rows={5}
          />
        </CardContent>
      </Card>

      {/* Trending Keywords */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-orange-500" />
            <T>Trending products (social media)</T>
          </CardTitle>
          <CardDescription className="text-xs"><T>Products you saw going viral on TikTok/Reels. Separate with commas. Hermes searches Shopee for these names.</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-semibold"><T>Auto-detect best-sellers</T></h4>
              <p className="text-xs text-muted-foreground mt-0.5"><T>Also pulls Shopee&apos;s top-selling products every day (no keywords needed)</T></p>
            </div>
            <Switch
              checked={config.trending_auto === "true"}
              onCheckedChange={v => update("trending_auto", v ? "true" : "false")}
            />
          </div>
          <Textarea
            value={config.trending}
            onChange={e => update("trending", e.target.value)}
            placeholder={`fone bluetooth viral tiktok
            perfume importado que bombou no reels
            caneca térmica stanley shopee
            mini projetor portátil quarto`}
            className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl min-h-[80px] font-medium text-sm"
            rows={4}
          />
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            <T>Tip: open TikTok now, look at the first 3 products that appear, copy the names here.</T>
          </p>
        </CardContent>
      </Card>

      {/* Schedule */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Clock className="w-4 h-4 text-primary" />
            <T>Publishing schedule</T>
          </CardTitle>
          <CardDescription className="text-xs"><T>Hermes schedules posts at random times inside this window to look natural.</T></CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold"><T>Start time</T></Label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="number" min={0} max={23}
                  value={config.start_hour}
                  onChange={e => update("start_hour", e.target.value)}
                  className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 w-16 font-medium text-center"
                />
                <span className="text-muted-foreground text-xs">h (±{config.jitter_max || 0} min)</span>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold"><T>End time</T></Label>
              <Input
                type="number" min={0} max={23}
                value={config.end_hour}
                onChange={e => update("end_hour", e.target.value)}
                className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 w-16 font-medium text-center"
              />
            </div>
            <div className="space-y-1.5 col-span-2">
              <Label className="text-xs font-semibold">Intervalo (min)</Label>
              <div className="flex items-center gap-1.5">
                <Input
                  type="number" min={10} max={180}
                  value={config.interval_min}
                  onChange={e => update("interval_min", e.target.value)}
                  className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 w-16 font-medium text-center"
                />
                <span className="text-muted-foreground text-xs">a</span>
                <Input
                  type="number" min={10} max={240}
                  value={config.interval_max}
                  onChange={e => update("interval_max", e.target.value)}
                  className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl h-10 w-16 font-medium text-center"
                />
                <span className="text-muted-foreground text-xs">min</span>
              </div>
            </div>
          </div>
          <div className="mt-4 p-3 rounded-xl bg-muted/30 border border-border/20">
            <p className="text-xs text-muted-foreground font-medium">
              <Play className="w-3 h-3 inline mr-1" />
              {schedulePreview()}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Save + Test buttons */}
      <div className="flex justify-between items-center pt-2">
        <p className="text-xs text-muted-foreground">
          {loaded ? (
            config.enabled === "true"
              ? "Hermes pesquisará amanhã às 07:00 e distribuirá os posts ao longo do dia."
              : t("Automation paused. No automatic posts will be created.")
          ) : t("Loading...")}
        </p>
        <div className="flex items-center gap-2">
          <Button onClick={handleSave} disabled={saving} className="rounded-xl font-bold min-w-[140px] shadow-sm">
            <Save className="w-4 h-4 mr-2" />
            {saving ? t("Saving...") : t("Save")}
          </Button>
          <Button onClick={handleTest} disabled={testing || saving} variant="outline" className="rounded-xl font-bold shadow-sm">
            <Zap className="w-4 h-4 mr-2 text-orange-500" />
            {testing ? "Testando..." : "Testar Agora"}
          </Button>
        </div>
      </div>

      {/* Test Progress Panel */}
      {lastTest && (
        <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden animate-in fade-in slide-in-from-top-4">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold flex items-center gap-2">
              {lastTest.status === "success" && <CheckCircle2 className="w-4 h-4 text-green-500" />}
              {lastTest.status === "failed" && <XCircle className="w-4 h-4 text-red-500" />}
              {lastTest.status === "running" && <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />}
              {lastTest.productName}
            </CardTitle>
            <CardDescription className="text-xs flex items-center gap-3">
              <span>{lastTest.sales.toLocaleString()} vendas</span>
              <span>{lastTest.price}</span>
              <span className="text-muted-foreground/60">keyword: {lastTest.keyword}</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {lastTest.status === "running" && lastTest.platforms.length === 0 && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="w-3 h-3 animate-spin" />
                <T>Searching for a product and publishing...</T>
              </div>
            )}
            {lastTest.platforms.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {lastTest.platforms.map((p) => (
                  <div key={p.platform} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                    p.status === "success" ? "bg-green-50 border-green-200 text-green-700 dark:bg-green-950 dark:border-green-800 dark:text-green-400" :
                    p.status === "failed" ? "bg-red-50 border-red-200 text-red-700 dark:bg-red-950 dark:border-red-800 dark:text-red-400" :
                    "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-400"
                  }`}>
                    {p.status === "success" && <CheckCircle2 className="w-3 h-3" />}
                    {p.status === "failed" && <XCircle className="w-3 h-3" />}
                    {p.status !== "success" && p.status !== "failed" && <Loader2 className="w-3 h-3 animate-spin" />}
                    {p.platform}
                  </div>
                ))}
              </div>
            )}
            {lastTest.status !== "running" && (
              <Link
                href={`/executions?search=${lastTest.executionId}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline mt-1"
              >
                <ExternalLink className="w-3 h-3" />
                <T>View execution details</T>
              </Link>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
