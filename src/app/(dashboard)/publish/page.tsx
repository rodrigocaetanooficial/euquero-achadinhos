import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"
import { PublishInput } from "../publish-input"
import PlatformIcon, { hasPlatformIcon } from "@/components/platform-icon"
import { tt } from "@/lib/ui-text"
import { getUserLang } from "@/lib/lang-server"
import { 
  Send, 
  TrendingUp, 
  MousePointerClick, 
  Link2, 
  Activity, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  ArrowUpRight, 
  Sparkles,
  MapPin,
  Globe,
  Radio,
  History,
  AlertTriangle,
  ShoppingBag,
  BarChart3
} from "lucide-react"

const statusConfig: Record<string, { label: string; icon: typeof CheckCircle2; className: string; iconClassName: string }> = {
  success: { label: "Success", icon: CheckCircle2, className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20", iconClassName: "text-emerald-600 dark:text-emerald-500" },
  partial: { label: "Partial", icon: AlertTriangle, className: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20", iconClassName: "text-emerald-600 dark:text-emerald-500 animate-pulse" },
  failed: { label: "Failed", icon: AlertCircle, className: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20", iconClassName: "text-red-600 dark:text-red-500" },
  running: { label: "Running", icon: Clock, className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20", iconClassName: "text-blue-600 dark:text-blue-500 animate-spin" },
  pending: { label: "Pending", icon: Clock, className: "bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/20", iconClassName: "text-zinc-500" },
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

export default async function WarRoomPage() {
  const session = await auth()
  if (!session?.user) {
    redirect(`/login`)
  }
  const userId = (session?.user as { id?: string })?.id ?? ""
  const lang = await getUserLang(userId)

  // Buscar todas as métricas necessárias para a War Room
  const [
    totalExecutions, 
    totalLinks, 
    totalClicks, 
    recentExecutions, 
    platforms,
    recentClicks,
    recentErrors,
    platformMetrics,
  ] = await Promise.all([
    prisma.execution.count({ where: { userId } }),
    prisma.link.count({ where: { userId } }),
    prisma.linkClick.count({ where: { link: { userId } } }),
    prisma.execution.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: {
        id: true,
        status: true,
        productName: true,
        productImage: true,
        url: true,
        source: true,
        successfulPlatforms: true,
        totalPlatforms: true,
        createdAt: true,
        results: {
          select: { platform: true, status: true }
        }
      },
    }),
    prisma.userPlatform.findMany({
      where: { userId },
      orderBy: { platform: "asc" },
    }),
    prisma.linkClick.findMany({
      where: { link: { userId } },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        link: {
          select: { productName: true, shortCode: true }
        }
      }
    }),
    prisma.error.findMany({
      orderBy: { timestamp: "desc" },
      take: 5,
      select: {
        id: true,
        level: true,
        message: true,
        source: true,
        timestamp: true,
      },
    }),
    prisma.executionResult.groupBy({
      by: ["platform"],
      where: {
        execution: { userId },
      },
      _count: { status: true },
      orderBy: { _count: { status: "desc" } },
    }),
  ])

  const successRate = totalExecutions > 0
    ? Math.round((await prisma.execution.count({ where: { userId, status: "success" } })) / totalExecutions * 100)
    : 0

  return (
    <div className="space-y-6">
      {/* Top Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Radio className="w-6 h-6 text-primary animate-pulse shrink-0" />
            War Room
          </h1>
        </div>
        
        {/* Status indicator / quick action */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
            {tt("Monitor Active", lang)}
          </div>
        </div>
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: tt("Feed Clicks", lang), value: totalClicks, icon: MousePointerClick, color: "text-emerald-500", bg: "bg-emerald-500/10" },
          { label: tt("Links Created", lang), value: totalLinks, icon: Link2, color: "text-violet-500", bg: "bg-violet-500/10" },
          { label: tt("Posts Published", lang), value: totalExecutions, icon: Send, color: "text-blue-500", bg: "bg-blue-500/10" },
          { label: tt("Success Rate", lang), value: `${successRate}%`, icon: TrendingUp, color: "text-orange-500", bg: "bg-orange-500/10" },
        ].map((m) => (
          <div key={m.label} className="flex items-center gap-3.5 p-3.5 rounded-xl border border-border/40 bg-card/50 backdrop-blur-xs shadow-2xs">
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${m.bg} ${m.color}`}>
              <m.icon className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{m.label}</p>
              <p className="text-xl font-black tracking-tight text-foreground truncate mt-0.5">
                {typeof m.value === "number" ? m.value.toLocaleString() : m.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Link Distributor (Topo - Ocupa toda a largura) */}
      <Card className="shadow-md border-border/40 bg-card/45 backdrop-blur-md">
        <CardContent className="p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border/30 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-orange-500 text-white flex items-center justify-center shadow-xs">
                <Send className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-foreground">{tt("Link Distributor", lang)}</h2>
                <p className="text-xs text-muted-foreground">{tt("Enter the product link and publish to every channel at once.", lang)}</p>
              </div>
            </div>
            
            {/* Quick platforms status summary */}
            <div className="flex items-center gap-1">
              {platforms.map((p) => (
                <span 
                  key={p.platform} 
                  className={`w-2 h-2 rounded-full ${p.enabled ? "opacity-100" : "opacity-30"}`}
                  style={{ backgroundColor: getPlatformColor(p.platform) }}
                  title={`${p.platform}: ${p.enabled ? "Active" : "Inactive"}`}
                />
              ))}
            </div>
          </div>

          <PublishInput />
        </CardContent>
      </Card>

      {/* 3-Column Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Col 1: Publishing Queue (Execuções Recentes) */}
        <Card className="lg:col-span-1 shadow-md border-border/40 bg-card/45 backdrop-blur-md flex flex-col h-[calc(100vh-420px)] min-h-[450px]">
          <CardContent className="p-4 flex flex-col h-full space-y-4">
            <div className="flex items-center justify-between border-b border-border/30 pb-2">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <History className="w-4 h-4 text-primary" />
                {tt("Publishing Queue", lang)}
              </span>
              <span className="text-xs font-bold px-2 py-0.5 bg-muted/40 rounded-full text-muted-foreground">
                {recentExecutions.length} {tt("items", lang)}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 max-h-[calc(100vh-490px)]">
              {recentExecutions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center space-y-1">
                  <Clock className="w-7 h-7 text-muted-foreground/45" />
                  <p className="text-xs text-muted-foreground">{tt("No executions recorded yet.", lang)}</p>
                </div>
              ) : (
                recentExecutions.map((exec) => {
                  const status = statusConfig[exec.status] ?? statusConfig.pending
                  const StatusIcon = status.icon
                  return (
                    <div 
                      key={exec.id} 
                      className="flex items-start gap-2.5 p-2 rounded-xl border border-border/30 bg-muted/10 hover:bg-muted/20 dark:bg-muted/5 dark:hover:bg-muted/10 transition-all duration-200"
                    >
                      {/* Product Thumbnail */}
                      <div className="w-10 h-10 rounded-lg bg-muted border border-border/20 overflow-hidden shrink-0 flex items-center justify-center">
                        {exec.productImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={exec.productImage} alt={tt("Thumb", lang)} className="w-full h-full object-cover" />
                        ) : (
                          <ShoppingBag className="w-4.5 h-4.5 text-muted-foreground/30" />
                        )}
                      </div>

                      {/* Info & Status Indicator */}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate text-foreground leading-tight">
                          {exec.productName || tt("Unnamed product", lang)}
                        </p>
                        
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-xs text-muted-foreground">
                            {new Date(exec.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                          </span>
                          <span className="text-xs text-muted-foreground/50">•</span>
                          <span className="text-xs text-muted-foreground font-medium uppercase truncate max-w-[80px]">
                            {exec.source}
                          </span>
                        </div>

                        {/* List of Platforms Badge bubbles */}
                        {exec.results.length > 0 && (
                          <div className="flex gap-1 mt-1.5 flex-wrap">
                            {exec.results.map((r) => (
                              <span 
                                key={r.platform} 
                                className="w-2.5 h-2.5 rounded-full flex items-center justify-center" 
                                style={{ backgroundColor: getPlatformColor(r.platform) }}
                                title={`${r.platform}: ${r.status}`}
                              />
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Small Status Badge Icon */}
                      <div className={`p-1 rounded-lg shrink-0 ${status.className}`}>
                        <StatusIcon className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* Col 2: Recent Errors & Metrics by Platform */}
        <Card className="lg:col-span-1 shadow-md border-border/40 bg-card/45 backdrop-blur-md flex flex-col h-[calc(100vh-420px)] min-h-[450px]">
          <CardContent className="p-4 flex flex-col h-full space-y-4">

            {/* Recent Errors Section */}
            <div className="flex flex-col flex-1 min-h-[200px] space-y-3">
              <div className="flex items-center justify-between border-b border-border/30 pb-2">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  {tt("Recent Errors", lang)}
                </span>
                <span className="text-xs font-bold px-2 py-0.5 bg-muted/40 rounded-full text-muted-foreground">
                  {recentErrors.length} {tt("items", lang)}
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                {recentErrors.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center space-y-1">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500/45" />
                    <p className="text-xs text-muted-foreground">{tt("No recent errors", lang)}</p>
                  </div>
                ) : (
                  recentErrors.map((err) => (
                    <div
                      key={err.id}
                      className="flex items-start gap-2 p-2 rounded-xl border border-border/20 bg-muted/5 hover:bg-muted/10 transition-all duration-150"
                    >
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black uppercase text-white shrink-0 ${
                        err.level === "critical" ? "bg-red-500" :
                        err.level === "error" ? "bg-orange-500" :
                        "bg-amber-500"
                      }`}>
                        {err.level === "critical" ? "!!" : err.level === "error" ? "!" : "W"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate text-foreground leading-tight">
                          {err.message}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-xs text-muted-foreground">
                            {new Date(err.timestamp).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                          </span>
                          {err.source && (
                            <>
                              <span className="text-xs text-muted-foreground/50">•</span>
                              <span className="text-xs text-muted-foreground font-medium uppercase flex items-center gap-1">
                                {hasPlatformIcon(err.source) && <PlatformIcon name={err.source} size={11} />}
                                {err.source}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Platform Metrics Section */}
            <div className="flex flex-col min-h-[120px] pt-3 border-t border-border/40 space-y-3">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-blue-500" />
                {tt("Metrics by Platform", lang)}
              </span>

              <div className="grid grid-cols-2 gap-2 text-xs overflow-y-auto max-h-[100px] pr-1">
                {platformMetrics.length === 0 ? (
                  <p className="text-xs text-muted-foreground col-span-2 text-center py-4">{tt("No data", lang)}</p>
                ) : (
                  platformMetrics.map((pm) => {
                    const color = getPlatformColor(pm.platform)
                    return (
                      <div
                        key={pm.platform}
                        className="flex items-center justify-between p-1.5 rounded-lg border border-border/20 bg-muted/10 dark:bg-muted/5"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                          <span className="font-semibold capitalize text-foreground/80 truncate">
                            {pm.platform.replace("-shorts", "")}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-foreground shrink-0">
                          {pm._count.status}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

          </CardContent>
        </Card>

        {/* Col 3: Live Activity Feed & Active Platforms (Right Column - 1 Coluna de largura) */}
        <Card className="lg:col-span-1 shadow-md border-border/40 bg-card/45 backdrop-blur-md flex flex-col h-[calc(100vh-420px)] min-h-[450px]">
          <CardContent className="p-4 flex flex-col h-full space-y-4">
            
            {/* Live clicks section */}
            <div className="flex flex-col flex-1 min-h-[200px] space-y-3">
              <div className="flex items-center justify-between border-b border-border/30 pb-2">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-emerald-500" />
                  {tt("Real-time Clicks", lang)}
                </span>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1 max-h-[calc(100vh-625px)]">
                {recentClicks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center space-y-1">
                    <MousePointerClick className="w-7 h-7 text-muted-foreground/45" />
                    <p className="text-xs text-muted-foreground">{tt("Waiting for user clicks...", lang)}</p>
                  </div>
                ) : (
                  recentClicks.map((click) => {
                    const plColor = click.platform ? getPlatformColor(click.platform) : "#888"
                    return (
                      <div 
                        key={click.id} 
                        className="flex items-start gap-2.5 p-2 rounded-xl border border-border/20 bg-muted/5 hover:bg-muted/10 transition-all duration-150"
                      >
                        {/* Platform Indicator */}
                        <div 
                           className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black uppercase text-white shrink-0 shadow-2xs"
                           style={{ backgroundColor: plColor }}
                           title={click.platform || "Direto"}
                        >
                          {hasPlatformIcon(click.platform) ? (
                            <PlatformIcon name={click.platform!} size={14} />
                          ) : (
                            click.platform ? click.platform.slice(0, 2) : "Any"
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate text-foreground leading-tight">
                            {click.link?.productName || tt("Undefined Product", lang)}
                          </p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-xs text-muted-foreground">
                              /{click.link?.shortCode || "link"}
                            </span>
                            <span className="text-xs text-muted-foreground/50">•</span>
                            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                              {click.country || "BR"}
                            </span>
                          </div>
                        </div>

                        {/* Timestamp */}
                        <span className="text-xs text-muted-foreground shrink-0 self-center">
                          {new Date(click.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* Channels Status section */}
            <div className="flex flex-col min-h-[100px] pt-3 border-t border-border/40 space-y-3">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-violet-500" />
                {tt("Active Channels", lang)}
              </span>
              
              <div className="grid grid-cols-2 gap-2 text-xs overflow-y-auto max-h-[80px] pr-1">
                {platforms.map((p) => (
                  <div 
                    key={p.platform} 
                    className="flex items-center justify-between p-1.5 rounded-lg border border-border/20 bg-muted/10 dark:bg-muted/5"
                  >
                    <span className="font-semibold capitalize text-foreground/80 truncate max-w-[65px]">
                      {p.platform.replace("-shorts", "")}
                    </span>
                    <span className={`w-1.5 h-1.5 rounded-full ${p.enabled ? "bg-emerald-500 animate-pulse" : "bg-zinc-400"}`} />
                  </div>
                ))}
              </div>
            </div>

          </CardContent>
        </Card>

      </div>
    </div>
  )
}
