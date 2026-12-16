"use client"

import { T, useT } from "@/components/ui/t"
import { useCallback, useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { toast } from "sonner"
import {
  Save, Sparkles, CheckCircle2, XCircle, Clock, ThumbsUp, ThumbsDown, Send,
  Loader2, Gauge, ShieldQuestion, Tag, Filter, SlidersHorizontal, Ban,
} from "lucide-react"

interface Candidate {
  url: string
  name: string
  category: string
  price: number
  image: string
  sales: number
  source: string
  score: number
  confidence: number
  breakdown: Record<string, number>
  reasons: string[]
  status: string
  analyzed_at: string
  feedback?: string
  rejected_by?: string
  score_with_ai?: number
  ai?: {
    utility: number
    innovation: number
    visual_appeal: number
    social_potential: number
    editorial_fit: string
    reasons: string[]
    bonus: number
    max_bonus: number
  }
}

interface Stats {
  analyzed: number
  approved: number
  rejected: number
  review: number
  queued: number
  avg_score: number
  approval_rate: number
  breakdown_avg: Record<string, number>
  top_category: { name: string; count: number }
  top_rejected: { name: string; count: number }
}

const CRITERIA: Array<[string, string]> = [
  ["utility", "Utilidade prática"],
  ["innovation", "Inovação / diferencial"],
  ["visual", "Apelo visual"],
  ["social", "Potencial social"],
  ["reputation", "Reputação / vendas"],
  ["value", "Custo-benefício"],
  ["ad_quality", "Qualidade do anúncio"],
]

const REJECT_REASONS = [
  "Produto desinteressante",
  "Muito genérico",
  "Categoria errada",
  "Preço ruim",
  "Baixa qualidade",
  "Repetido",
  "Pouco visual",
  "Não combina com o público",
]

function statusBadge(status: string) {
  const map: Record<string, { cls: string; icon: React.ReactNode; label: string }> = {
    priority: { cls: "bg-orange-50 border-orange-200 text-orange-700 dark:bg-orange-950 dark:border-orange-800 dark:text-orange-400", icon: <Sparkles className="w-3 h-3" />, label: "Prioritário" },
    approved: { cls: "bg-green-50 border-green-200 text-green-700 dark:bg-green-950 dark:border-green-800 dark:text-green-400", icon: <CheckCircle2 className="w-3 h-3" />, label: "Aprovado" },
    review: { cls: "bg-yellow-50 border-yellow-200 text-yellow-700 dark:bg-yellow-950 dark:border-yellow-800 dark:text-yellow-400", icon: <Clock className="w-3 h-3" />, label: "Revisão" },
    rejected: { cls: "bg-red-50 border-red-200 text-red-700 dark:bg-red-950 dark:border-red-800 dark:text-red-400", icon: <XCircle className="w-3 h-3" />, label: "Rejeitado" },
    queued: { cls: "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-400", icon: <Clock className="w-3 h-3" />, label: "Na fila" },
    scheduled: { cls: "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950 dark:border-blue-800 dark:text-blue-400", icon: <Clock className="w-3 h-3" />, label: "Agendado" },
    published: { cls: "bg-primary/10 border-primary/20 text-primary", icon: <CheckCircle2 className="w-3 h-3" />, label: "Publicado" },
  }
  return map[status] || { cls: "bg-muted border-border text-muted-foreground", icon: null, label: status }
}

export default function CurationPage() {
  const t = useT()
  const [stats, setStats] = useState<Stats | null>(null)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [activating, setActivating] = useState<string | null>(null)
  const [reasonFor, setReasonFor] = useState<Record<string, string>>({})
  const [simOpen, setSimOpen] = useState(false)

  useEffect(() => {
    // Busca inicial. Mesmo padrao da tela de Automação: fetch + .then, sem
    // estado derivado de efeito.
    let alive = true
    fetch("/api/curation", { credentials: "include" })
      .then(r => r.json())
      .then(d => {
        if (!alive || d.error) return
        setStats(d.stats)
        setCandidates(d.candidates || [])
      })
      .catch(() => {})
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/curation", { credentials: "include" })
      const data = await res.json()
      if (!data.error) {
        setStats(data.stats)
        setCandidates(data.candidates || [])
      }
    } catch {}
    setLoading(false)
  }, [])

  const act = async (c: Candidate, action: "approve" | "reject" | "publish", extra?: Record<string, string>) => {
    setActivating(c.url)
    try {
      const res = await fetch("/api/curation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ url: c.url, action, ai: true, ...extra }),
      })
      const data = await res.json()
      if (data.ok || data.status) {
        toast.success(
          action === "approve" ? "Produto aprovado" :
          action === "reject" ? "Produto rejeitado" :
          "Publicação iniciada"
        )
        load()
      } else {
        toast.error(data.error || "Erro")
      }
    } catch {
      toast.error("Erro de conexão")
    }
    setActivating(null)
  }

  const byStatus = (s: string) => candidates.filter(c => c.status === s)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-primary shrink-0" />
            <T>Smart Curation</T>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            <T>Every product found is scored before entering the publishing queue. Nothing goes out just because it sells a lot.</T>
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /><T>Loading...</T>
        </div>
      ) : (
        <Tabs defaultValue="overview">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="overview"><Gauge className="w-3.5 h-3.5" /><T>Overview</T></TabsTrigger>
            <TabsTrigger value="approved">
              <CheckCircle2 className="w-3.5 h-3.5" /><T>Approved</T>
              {(stats?.approved ?? 0) > 0 && <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">{stats!.approved}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="rules"><SlidersHorizontal className="w-3.5 h-3.5" /><T>Rules</T></TabsTrigger>
          </TabsList>

          {/* ── Visão Geral (seção 18/39) ── */}
          <TabsContent value="overview" className="space-y-4 pt-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <SummaryCard icon={<CheckCircle2 className="w-4 h-4" />} label={<T>Approved</T>} value={stats?.approved ?? 0} tone="green" />
              <SummaryCard icon={<Tag className="w-4 h-4" />} label={<T>Average score</T>} value={stats?.avg_score ?? 0} suffix="/100" />
              <SummaryCard icon={<Gauge className="w-4 h-4" />} label={<T>Approval rate</T>} value={stats?.approval_rate ?? 0} suffix="%" />
              <SummaryCard icon={<Filter className="w-4 h-4" />} label={<T>Top category</T>} value={stats?.top_category?.name ?? "—"} small />
            </div>

            <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold"><T>Average score by criterion</T></CardTitle>
                <CardDescription className="text-xs"><T>Where the approved products earn and lose points</T></CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {CRITERIA.map(([key, label]) => {
                  const avg = stats?.breakdown_avg?.[key] ?? 0
                  const max: Record<string, number> = { utility: 20, innovation: 20, visual: 15, social: 15, reputation: 15, value: 10, ad_quality: 5 }
                  const pct = Math.min(100, (avg / (max[key] || 1)) * 100)
                  return (
                    <div key={key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-muted-foreground">{t(label)}</span>
                        <span className="font-bold tabular-nums">{avg.toFixed(1)}<span className="text-muted-foreground font-normal">/{max[key]}</span></span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="approved" className="pt-4">
            <ProductList
              emptyText={<T>No approved product yet.</T>}
              items={[...byStatus("approved"), ...byStatus("priority")]}
              activating={activating}
              reasonFor={reasonFor}
              setReasonFor={setReasonFor}
              act={act}
            />
          </TabsContent>

          {/* ── Regras (seções 19-29, 41) ── */}
          <TabsContent value="rules" className="pt-4 space-y-6">
            <RulesTab onSaved={load} onSimOpen={setSimOpen} simOpen={simOpen} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}

function SummaryCard({ icon, label, value, suffix, tone, small }: {
  icon: React.ReactNode
  label: React.ReactNode
  value: number | string
  suffix?: string
  tone?: "green" | "red" | "yellow"
  small?: boolean
}) {
  const toneCls = tone === "green" ? "text-green-600 dark:text-green-400"
    : tone === "red" ? "text-red-600 dark:text-red-400"
    : tone === "yellow" ? "text-yellow-600 dark:text-yellow-400"
    : "text-foreground"
  return (
    <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
      <CardContent className="pt-5 pb-4">
        <div className="flex items-center gap-2 text-muted-foreground mb-2">{icon}<span className="text-xs font-semibold uppercase tracking-wide">{label}</span></div>
        <div
          className={`font-extrabold tabular-nums ${small ? "text-base truncate" : "text-3xl"} ${toneCls}`}
          title={typeof value === "string" ? value : undefined}
        >
          {value}{suffix && <span className="text-sm text-muted-foreground font-medium ml-0.5">{suffix}</span>}
        </div>
      </CardContent>
    </Card>
  )
}

function ProductList({ items, emptyText, activating, reasonFor, setReasonFor, act }: {
  items: Candidate[]
  emptyText: React.ReactNode
  activating: string | null
  reasonFor: Record<string, string>
  setReasonFor: (fn: (p: Record<string, string>) => Record<string, string>) => void
  act: (c: Candidate, action: "approve" | "reject" | "publish", extra?: Record<string, string>) => void
}) {
  const t = useT()
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground py-8 text-center">{emptyText}</p>
  }
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map(c => {
        const badge = statusBadge(c.status)
        const busy = activating === c.url
        return (
          <Card key={c.url} className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden flex flex-col">
            <div className="flex gap-3 p-3 pb-0">
              {c.image && (
                <div className="w-20 h-20 rounded-xl overflow-hidden bg-muted shrink-0 border border-border/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.image} alt="" className="w-full h-full object-cover" loading="lazy" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold leading-snug line-clamp-2">{c.name}</p>
                <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                  <span className="font-bold text-foreground">R$ {Number(c.price).toFixed(2)}</span>
                  <span>·</span>
                  <span>{c.sales.toLocaleString()} <T>sold</T></span>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badge.cls}`}>
                    {badge.icon}{badge.label}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border/40 bg-muted/40 text-[11px] font-bold tabular-nums">
                    {t("Score")} {c.score_with_ai ?? c.score}
                    {c.ai && <span className="text-green-600 dark:text-green-400">+{c.ai.bonus}</span>}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-border/40 bg-muted/40 text-[11px] font-medium tabular-nums text-muted-foreground">
                    <ShieldQuestion className="w-3 h-3" />{c.confidence}%
                  </span>
                </div>
              </div>
            </div>

            <CardContent className="p-3 pt-2 flex-1 flex flex-col gap-2">
              {c.reasons.length > 0 && (
                <ul className="space-y-0.5 text-xs">
                  {c.reasons.slice(0, 5).map((r, i) => (
                    <li key={i} className={r.startsWith("+") ? "text-green-700 dark:text-green-400" : "text-muted-foreground"}>{r}</li>
                  ))}
                </ul>
              )}
              {c.breakdown && Object.keys(c.breakdown).length > 0 && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground pt-1 border-t border-border/30">
                  {CRITERIA.map(([k, label]) => (
                    <div key={k} className="flex justify-between gap-1">
                      <span className="truncate">{t(label)}</span>
                      <span className="font-semibold tabular-nums text-foreground">{(c.breakdown[k] ?? 0).toFixed(0)}</span>
                    </div>
                  ))}
                </div>
              )}
              {c.feedback && <p className="text-[11px] text-muted-foreground italic">“{c.feedback}”</p>}
              {c.ai && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-2 space-y-1">
                  <p className="text-[11px] font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-primary" />
                    {t("AI review")} <span className="text-green-600 dark:text-green-400">+{c.ai.bonus}/{c.ai.max_bonus}</span>
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {c.ai.reasons.slice(0, 3).map((r, i) => (
                      <span key={i} className="text-[10px] px-1.5 py-0.5 rounded bg-background/60 border border-border/30">{r}</span>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-auto pt-1.5 flex flex-wrap gap-1.5">
                {(c.status === "review" || c.status === "rejected") && (
                  <Button size="sm" variant="outline" className="h-7 rounded-lg text-xs" disabled={busy}
                    onClick={() => act(c, "approve")}>
                    <ThumbsUp className="w-3 h-3 mr-1" /><T>Approve</T>
                  </Button>
                )}
                {(c.status === "review" || c.status === "approved" || c.status === "priority") && (
                  <Button size="sm" variant="outline" className="h-7 rounded-lg text-xs" disabled={busy}
                    onClick={() => act(c, "reject", { reason: reasonFor[c.url] })}>
                    <ThumbsDown className="w-3 h-3 mr-1" /><T>Reject</T>
                  </Button>
                )}
                {(c.status === "approved" || c.status === "priority") && (
                  <Button size="sm" className="h-7 rounded-lg text-xs" disabled={busy}
                    onClick={() => act(c, "publish")}>
                    <Send className="w-3 h-3 mr-1" /><T>Publish now</T>
                  </Button>
                )}
                {(c.status === "review" || c.status === "rejected") && (
                  <select
                    value={reasonFor[c.url] || ""}
                    onChange={e => setReasonFor(p => ({ ...p, [c.url]: e.target.value }))}
                    className="h-7 rounded-lg border border-border/40 bg-background px-1.5 text-[11px] text-muted-foreground max-w-[9.5rem]"
                  >
                    <option value=""><T>Reason</T></option>
                    {REJECT_REASONS.map(r => <option key={r} value={r}>{t(r)}</option>)}
                  </select>
                )}
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}

function RulesTab({ onSaved, onSimOpen, simOpen }: {
  onSaved: () => void
  onSimOpen: (v: boolean) => void
  simOpen: boolean
}) {
  const t = useT()
  const [cfg, setCfg] = useState<Record<string, string>>({})
  const [sim, setSim] = useState(simOpen)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch("/api/hermes/config", { credentials: "include" })
      .then(r => r.json())
      .then(d => { if (!d.error) setCfg(d) })
      .catch(() => {})
  }, [])

  const set = (k: string, v: string) => setCfg(p => ({ ...p, [k]: v }))
  const on = (k: string) => cfg[k] === "true"

  const toggleSim = (v: boolean) => {
    setSim(v)
    onSimOpen(v)
    set("curation_simulation", v ? "true" : "false")
  }

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/hermes/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(cfg),
        signal: AbortSignal.timeout(15000),
      })
      if (res.ok) {
        toast.success(<T>Rules saved</T> as unknown as string)
        onSaved()
      } else {
        toast.error("Erro ao salvar")
      }
    } catch (e) {
      toast.error(`Erro: ${e instanceof Error ? e.message : "desconhecido"}`)
    }
    setSaving(false)
  }

  const weights = (() => {
    try { return JSON.parse(cfg.curation_weights || "{}") } catch { return {} }
  })() as Record<string, number>
  const total = CRITERIA.reduce((s, [k]) => s + (Number(weights[k]) || 0), 0)

  const setWeight = (k: string, v: number) =>
    set("curation_weights", JSON.stringify({ ...weights, [k]: v }))

  return (
    <div className="space-y-5 max-w-3xl">
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <CardContent className="pt-6 space-y-5">
          <ToggleRow label={<T>Enable Smart Curation</T>} desc={<T>Every product found is analyzed before entering the publishing queue.</T>} checked={on("curation_enabled")} onChange={v => set("curation_enabled", v ? "true" : "false")} />
          <ToggleRow label={<T>Simulation mode</T>} desc={<T>Searches, scores and records the decisions — but never publishes. Use it for the first days.</T>} checked={sim} onChange={toggleSim} />
          <ToggleRow label={<T>Auto-publish approved products</T>} desc={<T>Approved products enter the posting queue automatically.</T>} checked={on("curation_autopublish")} onChange={v => set("curation_autopublish", v ? "true" : "false")} />
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold"><T>Score thresholds</T></CardTitle>
          <CardDescription className="text-xs"><T>0–100 scale. A product below the minimum never enters the queue.</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ScoreSlider label={<T>Minimum score</T>} value={Number(cfg.curation_min_score ?? 70)} min={50} max={100} onChange={v => set("curation_min_score", String(v))} />
          <ScoreSlider label={<T>Priority score</T>} value={Number(cfg.curation_priority_score ?? 80)} min={50} max={100} onChange={v => set("curation_priority_score", String(v))} />
          <ScoreSlider label={<T>Review score</T>} value={Number(cfg.curation_review_score ?? 60)} min={0} max={100} onChange={v => set("curation_review_score", String(v))} />
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold"><T>Products below the minimum score</T></Label>
            <select
              value={cfg.curation_below_action || "review"}
              onChange={e => set("curation_below_action", e.target.value)}
              className="h-9 w-full rounded-xl border border-border/40 bg-white/50 dark:bg-zinc-950/50 px-3 text-sm"
            >
              <option value="reject"><T>Reject automatically</T></option>
              <option value="review"><T>Send to review</T></option>
              <option value="history"><T>Keep in history only</T></option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold"><T>Criteria weights</T></CardTitle>
          <CardDescription className="text-xs">
            <T>Total</T>: <strong className={total === 100 ? "text-green-600" : "text-red-600"}>{total}</strong> — <T>the score is normalized, so any total still works</T>.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {CRITERIA.map(([k, label]) => (
            <div key={k} className="flex items-center gap-3">
              <span className="text-sm font-medium w-44 shrink-0">{t(label)}</span>
              <input
                type="range" min={0} max={30} step={1}
                value={Number(weights[k]) || 0}
                onChange={e => setWeight(k, Number(e.target.value))}
                className="flex-1 accent-[hsl(var(--primary))]"
              />
              <Input
                type="number" min={0} max={30}
                value={Number(weights[k]) || 0}
                onChange={e => setWeight(k, Number(e.target.value) || 0)}
                className="w-16 h-8 text-center font-bold"
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2"><Ban className="w-4 h-4 text-red-500" /><T>Blocked categories</T></CardTitle>
          <CardDescription className="text-xs"><T>Products in these categories never enter the queue.</T></CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={cfg.curation_blocked_categories ?? ""}
            onChange={e => set("curation_blocked_categories", e.target.value)}
            rows={4}
            className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl text-sm"
          />
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2"><Ban className="w-4 h-4 text-red-500" /><T>Blocked keywords</T></CardTitle>
          <CardDescription className="text-xs"><T>If the product name contains any of these, it is blocked.</T></CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            value={cfg.curation_blocked_keywords ?? ""}
            onChange={e => set("curation_blocked_keywords", e.target.value)}
            rows={3}
            className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl text-sm"
          />
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary" /><T>Editorial priorities</T></CardTitle>
          <CardDescription className="text-xs"><T>Categories and words that earn bonus points. They never guarantee approval.</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold"><T>Priority categories (comma separated)</T></Label>
            <Textarea value={cfg.curation_priority_categories ?? ""} onChange={e => set("curation_priority_categories", e.target.value)} rows={4}
              className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl text-sm" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold"><T>Priority keywords (comma separated)</T></Label>
            <Textarea value={cfg.curation_priority_keywords ?? ""} onChange={e => set("curation_priority_keywords", e.target.value)} rows={3}
              className="bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl text-sm" />
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold"><T>Repeat control</T></CardTitle>
          <CardDescription className="text-xs"><T>Do not post an equivalent product within this period.</T></CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          <Input
            type="number" min={7} max={180} step={1}
            value={cfg.curation_repeat_days ?? 30}
            onChange={e => set("curation_repeat_days", e.target.value)}
            className="w-24 h-9 text-center font-bold"
          />
          <span className="text-sm text-muted-foreground"><T>days</T></span>
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-bold"><T>Duplicate sensitivity</T></CardTitle>
          <CardDescription className="text-xs">
            <T>How similar two titles must be to count as the same product. Lower keeps more products apart.</T>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          <Input
            type="number" min={0.3} max={0.9} step={0.05}
            value={cfg.curation_dup_threshold ?? 0.6}
            onChange={e => set("curation_dup_threshold", e.target.value)}
            className="w-24 h-9 text-center font-bold"
          />
          <span className="text-sm text-muted-foreground">0.30 – 0.90</span>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} className="rounded-xl font-bold min-w-[160px]">
          <Save className="w-4 h-4 mr-2" />
          {saving ? "Salvando..." : <T>Save rules</T>}
        </Button>
      </div>
    </div>
  )
}

function ToggleRow({ label, desc, checked, onChange }: { label: React.ReactNode; desc: React.ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <h4 className="text-sm font-semibold">{label}</h4>
        <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

function ScoreSlider({ label, value, min, max, onChange }: { label: React.ReactNode; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold">{label}</Label>
        <span className="text-sm font-bold tabular-nums text-primary">{value}</span>
      </div>
      <input
        type="range" min={min} max={max} step={1} value={value}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-[hsl(var(--primary))]"
      />
      <div className="flex justify-between text-[10px] text-muted-foreground"><span>{min}</span><span>{max}</span></div>
    </div>
  )
}
