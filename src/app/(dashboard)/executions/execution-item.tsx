"use client"

import { useState, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import { CheckCircle2, Clock, AlertCircle, XCircle, ChevronDown, ChevronUp, Image as ImageIcon, Link2, ExternalLink } from "lucide-react"
import PlatformIcon from "@/components/platform-icon"
import { T, useT } from "@/components/ui/t"

const statusMap: Record<string, { label: string; icon: typeof CheckCircle2; color: string; bg: string; border: string }> = {
  success: { label: "Success", icon: CheckCircle2, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
  partial: { label: "Partial", icon: AlertCircle, color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20" },
  failed: { label: "Failed", icon: XCircle, color: "text-red-600 dark:text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
  running: { label: "Running", icon: Clock, color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20 animate-pulse" },
  pending: { label: "Pending", icon: Clock, color: "text-zinc-500 dark:text-zinc-400", bg: "bg-zinc-500/10", border: "border-zinc-500/20" },
}

const sourceMap: Record<string, string> = {
  manual: "Manual",
  hermes: "Hermes Agent",
  api: "API",
  scheduler: "Agendado",
}

function getPlatformColor(platform: string): string {
  const colors: Record<string, string> = {
    whatsapp: "#25D366",
    facebook: "#1877F2",
    instagram: "#E4405F",
    telegram: "#0088CC",
    tiktok: "#000000",
    pinterest: "#BD081C",
    "youtube-shorts": "#FF0000",
  }
  return colors[platform] ?? "#888888"
}

interface ExecutionResult {
  platform: string
  status: string
  errorMessage: string | null
  publishedUrl: string | null
}

interface ExecutionError {
  id: string
  level: string
  message: string
  details: string | null
  source: string | null
  timestamp: Date
  count: number
}

interface ExecutionProps {
  id: string
  url: string
  productName: string | null
  productImage: string | null
  status: string
  source: string
  totalPlatforms: number
  successfulPlatforms: number
  createdAt: Date
  link: { shortCode: string } | null
  results: ExecutionResult[]
  errors: ExecutionError[]
}

export function ExecutionItem({ exec }: { exec: ExecutionProps }) {
  const t = useT()
  const [expanded, setExpanded] = useState(false)
  const [origin, setOrigin] = useState("")

  useEffect(() => {
    setOrigin(process.env.NEXT_PUBLIC_APP_URL || window.location.origin)
  }, [])
  
  const st = statusMap[exec.status] ?? statusMap.pending
  const StIcon = st.icon

  const hasIssues = exec.status === "failed" || exec.status === "partial" || exec.errors.length > 0 || exec.results.some(r => r.status === "failed" || r.errorMessage)

  return (
    <div className="transition-all duration-200">
      <div 
        className={`p-4 transition-colors ${hasIssues ? "cursor-pointer hover:bg-muted/20" : ""}`}
        onClick={() => hasIssues && setExpanded(!expanded)}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            {/* Status Icon */}
            <div className={`mt-0.5 p-2 rounded-xl shrink-0 border ${st.bg} ${st.border} ${st.color}`}>
              <StIcon className="w-4.5 h-4.5" />
            </div>

            {/* Thumbnail */}
            <div className="w-12 h-12 rounded-xl bg-muted overflow-hidden shrink-0 border border-border/30 flex items-center justify-center">
              {exec.productImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={exec.productImage} alt={t("Product")} className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-5 h-5 text-muted-foreground/30" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              {exec.link ? (
                <a
                  href={`${origin}/${exec.link.shortCode}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-bold truncate text-primary hover:underline inline-flex items-center gap-1 max-w-full"
                  onClick={(e) => e.stopPropagation()}
                >
                  {exec.productName || "Produto sem identificação"}
                  <ExternalLink className="w-3 h-3 text-muted-foreground" />
                </a>
              ) : (
                <p className="text-sm font-bold truncate text-foreground">
                  {exec.productName || "Produto sem identificação"}
                </p>
              )}
              
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <Badge variant="outline" className={`text-xs font-bold px-2 py-0.5 rounded-full border ${st.bg} ${st.border} ${st.color}`}>
                  {t(st.label)}
                </Badge>
                <span className="text-xs text-muted-foreground font-semibold">{sourceMap[exec.source] ?? exec.source}</span>
                <span className="text-xs text-muted-foreground/50">•</span>
                <span className="text-xs text-muted-foreground font-medium">
                  {exec.successfulPlatforms}/{exec.totalPlatforms} canais
                </span>
                {exec.link && (
                  <code className="text-xs font-mono font-bold text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded border border-border/30">
                    /{exec.link.shortCode}
                  </code>
                )}
                {hasIssues && (
                  <span className="text-xs font-bold text-primary hover:text-primary/80 transition-colors flex items-center gap-0.5 ml-1 select-none">
                    {expanded ? "Esconder detalhes" : "Ver detalhes"}
                    {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </span>
                )}
              </div>
            </div>
          </div>
          
          <div className="text-right shrink-0">
            <p className="text-xs font-bold text-foreground">
              {new Date(exec.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", timeZone: "America/Sao_Paulo" })}
            </p>
            <p className="text-xs font-medium text-muted-foreground mt-0.5">
              {new Date(exec.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
            </p>
          </div>
        </div>

        {/* Status badges for platforms with micro-icons (always visible) */}
        {exec.results.length > 0 && (
          <div className="flex gap-2 mt-3.5 ml-[4.5rem] flex-wrap">
            {exec.results.map((r) => {
              const color = getPlatformColor(r.platform)
              return (
                <span
                  key={r.platform}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-bold border transition-colors ${
                    r.status === "success"
                      ? "bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 border-emerald-500/10"
                      : r.status === "failed"
                        ? "bg-red-500/5 text-red-600 dark:text-red-400 border-red-500/10"
                        : "bg-muted text-muted-foreground border-border/30"
                  }`}
                >
                  <PlatformIcon name={r.platform} size={11} className="shrink-0" style={{ color }} />
                  <span className="capitalize">{r.platform.replace("-shorts", "")}</span>
                </span>
              )
            })}
          </div>
        )}
      </div>

      {/* Expandable Details Area (Terminal style) */}
      {expanded && hasIssues && (
        <div className="bg-muted/10 p-4 border-t border-border/30 ml-[4.5rem] mr-4 mb-4 rounded-b-2xl space-y-4 shadow-inner">
          
          <div className="text-xs space-y-1">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider"><T>Link found:</T></p>
            <a href={exec.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all block font-semibold flex items-center gap-1">
              {exec.url}
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>

          {/* Platform specific errors */}
          {exec.results.filter(r => r.status === "failed" || r.errorMessage).length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-foreground/80 uppercase tracking-wider flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-500" /> Erros de Publicação por Canal
              </h4>
              <div className="space-y-2">
                {exec.results.filter(r => r.status === "failed" || r.errorMessage).map(r => {
                  const color = getPlatformColor(r.platform)
                  return (
                    <div key={r.platform} className="bg-card/60 backdrop-blur-md border border-red-500/10 rounded-xl p-3 text-xs flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <PlatformIcon name={r.platform} size={13} style={{ color }} />
                          <span className="font-bold text-foreground/90 capitalize">{r.platform}</span>
                        </div>
                        <p className="text-muted-foreground leading-relaxed font-medium">{r.errorMessage || "Falha ao enviar postagem."}</p>
                      </div>
                      {r.publishedUrl?.startsWith("http") && (
                        <a href={r.publishedUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-primary hover:underline shrink-0 flex items-center gap-0.5">
                          Post
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* System Technical Errors */}
          {exec.errors && exec.errors.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-foreground/80 uppercase tracking-wider flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-red-500" /> Logs Técnicos do Console
              </h4>
              <div className="space-y-2.5">
                {exec.errors.map(err => (
                  <div key={err.id} className="bg-zinc-950 border border-border/30 rounded-xl overflow-hidden shadow-inner">
                    <div className="bg-white/5 border-b border-white/10 px-3.5 py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className={`w-1.5 h-1.5 rounded-full ${err.level === 'critical' ? 'bg-red-600 animate-pulse' : err.level === 'error' ? 'bg-orange-500' : 'bg-amber-400'}`}></span>
                        <span className="text-xs font-bold text-zinc-200">{err.message}</span>
                        {err.count > 1 && <Badge variant="secondary" className="text-xs px-1 py-0 h-4 shrink-0 font-bold bg-white/10 text-white border-0">x{err.count}</Badge>}
                      </div>
                      <span className="text-xs font-mono text-zinc-500 uppercase">{err.source || "Sistema"}</span>
                    </div>
                    {err.details && (
                      <div className="p-0">
                        <pre className="text-emerald-500 dark:text-emerald-400 p-3.5 text-[10.5px] overflow-x-auto font-mono leading-relaxed max-h-60 overflow-y-auto whitespace-pre-wrap select-text">
                          {err.details}
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  )
}
