"use client"

import { useEffect, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { TrendingUp, MousePointerClick, Send, CheckCircle2, Calendar, Loader2, ArrowUpRight, BarChart3, Activity, Wallet } from "lucide-react"
import { api } from "@/lib/api"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import PlatformIcon from "@/components/platform-icon"
import DailyChart from "@/components/daily-chart"
import { formatTickLabel } from "@/lib/analytics-aggregate"
import { formatBRLFromCents } from "@/lib/conversion-aggregate"
import { T, useT } from "@/components/ui/t"

interface AnalyticsData {
  totalExecutions: number
  successfulExecutions: number
  failedExecutions: number
  partialExecutions: number
  successRate: number
  topClickedProducts: Array<{ name: string; productUrl: string; shortCode: string; clicks: number; clicksByPlatform: Array<{ platform: string; count: number }> }>
  platformBreakdown: Array<{ platform: string; count: number; color: string }>
  totalPlatformPublishes: number
  days: number
  daily: {
    series: Array<{ date: string; executions: number; publishes: number; clicks: number; success: number; revenueCents: number; orders: number }>
    totals: { executions: number; publishes: number; clicks: number; success: number; revenueCents: number; orders: number; conversionRate: number }
  }
  revenue: { revenueCents: number; orders: number; conversionRate: number }
}

const platformColors: Record<string, string> = {
  whatsapp: "#25D366", 
  facebook: "#1877F2", 
  instagram: "#E4405F",
  telegram: "#0088CC", 
  tiktok: "#000000", 
  pinterest: "#BD081C", 
  "youtube-shorts": "#FF0000",
}

const platformLabels: Record<string, string> = {
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  instagram: "Instagram",
  telegram: "Telegram",
  tiktok: "TikTok",
  pinterest: "Pinterest",
  "youtube-shorts": "YouTube Shorts",
}

export default function AnalyticsPage() {
  const t = useT()
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState("30")

  useEffect(() => {
    setLoading(true)
    api(`/api/analytics?days=${days}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [days])

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-primary shrink-0" />
            <T>Performance & Analytics</T>
          </h1>
        </div>
        
        {/* Period Selector */}
        <div className="flex items-center gap-3 bg-muted/20 p-1.5 rounded-2xl border border-border/30">
          <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground pl-2 uppercase tracking-wider">
            <Calendar className="w-3.5 h-3.5 text-primary" />
            <span><T>Period</T></span>
          </div>
          <Select value={days} onValueChange={(val) => setDays(val || "30")}>
            <SelectTrigger className="w-[150px] h-9 bg-card border-border/40 rounded-xl text-xs font-semibold shadow-2xs">
              <SelectValue placeholder={t("Select...")}>
                {days === "7" ? t("Last 7 days") :
                 days === "15" ? t("Last 15 days") :
                 t("Last 30 days")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="rounded-xl border-border/40">
              <SelectItem value="7" className="text-xs font-medium"><T>Last 7 days</T></SelectItem>
              <SelectItem value="15" className="text-xs font-medium"><T>Last 15 days</T></SelectItem>
              <SelectItem value="30" className="text-xs font-medium"><T>Last 30 days</T></SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading && !data ? (
        <div className="p-24 flex flex-col items-center justify-center space-y-3 border border-border/40 bg-card/45 backdrop-blur-md rounded-2xl shadow-xs">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider"><T>Processing data...</T></div>
        </div>
      ) : !data ? (
        <div className="p-16 text-center text-sm text-muted-foreground bg-card/45 backdrop-blur-md rounded-2xl border border-border/40 shadow-xs">
          <T>Failed to load data. Try again later.</T>
        </div>
      ) : (
        <div className={loading ? "opacity-50 transition-opacity pointer-events-none" : "transition-opacity duration-300"}>
          
          {/* Metrics Top Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[
              { label: t("Total executions"), value: data.totalExecutions, icon: Send, gradient: "from-blue-500 to-indigo-600 shadow-blue-500/20" },
              { label: t("Successful posts"), value: data.successfulExecutions, icon: CheckCircle2, gradient: "from-emerald-500 to-teal-600 shadow-emerald-500/20" },
              { label: t("Recorded clicks"), value: data.totalPlatformPublishes, icon: MousePointerClick, gradient: "from-violet-500 to-purple-600 shadow-violet-500/20" },
              { label: t("Efficiency rate"), value: `${data.successRate}%`, icon: TrendingUp, gradient: "from-orange-500 to-rose-600 shadow-orange-500/20", highlight: true },
            ].map((stat) => (
              <Card key={stat.label} className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md hover:shadow-md hover:-translate-y-[2px] transition-all duration-300">
                <CardContent className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{stat.label}</span>
                    <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${stat.gradient} text-white flex items-center justify-center shadow-xs`}>
                      <stat.icon className="w-4 h-4" />
                    </div>
                  </div>
                  <p className={`text-3xl font-black tracking-tight ${stat.highlight ? "text-primary dark:text-orange-500" : "text-foreground"}`}>
                    {typeof stat.value === "number" ? stat.value.toLocaleString("pt-BR") : stat.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Revenue strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card className="md:col-span-1 shadow-xs border-border/40 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent backdrop-blur-md">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground"><T>Revenue (period)</T></span>
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-xs shadow-amber-500/20">
                    <Wallet className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-3xl font-black tracking-tight text-foreground">
                  {formatBRLFromCents(data.revenue.revenueCents)}
                </p>
                <p className="text-xs font-medium text-muted-foreground mt-1">
                  <T>Only paid+approved orders</T>
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Pedidos</span>
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs shadow-emerald-500/20">
                    <Send className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-3xl font-black tracking-tight text-foreground">
                  {data.revenue.orders.toLocaleString("pt-BR")}
                </p>
                <p className="text-xs font-medium text-muted-foreground mt-1">
                  Pedidos rastreados pelo Shopee Affiliate
                </p>
              </CardContent>
            </Card>
            <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground"><T>Conversion</T></span>
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center shadow-xs shadow-violet-500/20">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-3xl font-black tracking-tight text-foreground">
                  {(data.revenue.conversionRate * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
                </p>
                <p className="text-xs font-medium text-muted-foreground mt-1">
                  <T>Orders ÷ clicks in the period</T>
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md">
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-6">
                <Activity className="w-4.5 h-4.5 text-violet-500" />
                <h2 className="text-base font-bold"><T>Trend over the period</T></h2>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-10">
                <DailyChart
                  title={t("Executions per day")}
                  values={data.daily.series.map((p) => p.executions)}
                  labels={data.daily.series.map((p) => formatTickLabel(p.date))}
                  color="#6366f1"
                />
                <DailyChart
                  title={t("Posts per day")}
                  values={data.daily.series.map((p) => p.publishes)}
                  labels={data.daily.series.map((p) => formatTickLabel(p.date))}
                  color="#10b981"
                />
                <DailyChart
                  title={t("Clicks per day")}
                  values={data.daily.series.map((p) => p.clicks)}
                  labels={data.daily.series.map((p) => formatTickLabel(p.date))}
                  color="#f59e0b"
                />
                <DailyChart
                  title={t("Success per day")}
                  values={data.daily.series.map((p) => p.success)}
                  labels={data.daily.series.map((p) => formatTickLabel(p.date))}
                  color="#8b5cf6"
                />
                <DailyChart
                  title={t("Revenue per day (R$)")}
                  values={data.daily.series.map((p) => Math.round(p.revenueCents / 100))}
                  labels={data.daily.series.map((p) => formatTickLabel(p.date))}
                  color="#f59e0b"
                />
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Products clicks chart */}
            <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md">
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <MousePointerClick className="w-4.5 h-4.5 text-emerald-500" />
                    <T>Most clicked products</T>
                  </h2>
                  <span className="text-xs bg-muted/40 px-2 py-0.5 rounded-full text-muted-foreground font-bold uppercase tracking-wider">
                    Top 5
                  </span>
                </div>
                
                {data.topClickedProducts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-border/40 rounded-2xl bg-muted/5">
                    <MousePointerClick className="w-8 h-8 text-muted-foreground/30 mb-3" />
                    <p className="text-sm font-bold text-foreground"><T>No clicks recorded</T></p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-[250px] leading-relaxed">
                      {t("Share your shortened links from the last {days} days to see metrics here.").replace("{days}", String(days))}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {data.topClickedProducts.map((product, i) => (
                      <div key={product.shortCode} className="flex items-center gap-4 group">
                        <div className={`w-6.5 h-6.5 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          i === 0 ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400' : 
                          i === 1 ? 'bg-slate-500/10 text-slate-600 dark:text-slate-400' : 
                          i === 2 ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400' : 
                          'bg-muted text-muted-foreground'
                        }`}>
                          {i + 1}
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between text-xs font-semibold mb-1">
                            <a
                              href={product.productUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate hover:text-primary transition-colors pr-4 block text-foreground font-semibold"
                              title={product.name}
                            >
                              {product.name}
                            </a>
                            <span className="text-xs text-muted-foreground font-mono">/{product.shortCode}</span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-primary to-orange-500 transition-all duration-1000 ease-out"
                                style={{ width: `${data.topClickedProducts[0] && data.topClickedProducts[0].clicks > 0 ? (product.clicks / data.topClickedProducts[0].clicks) * 100 : 0}%` }}
                              />
                            </div>
                          </div>
                          {product.clicksByPlatform && product.clicksByPlatform.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {product.clicksByPlatform.map((cp) => (
                                <span
                                  key={cp.platform}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-muted/60 border border-border/30"
                                >
                                  <PlatformIcon name={cp.platform} size={10} />
                                  <span className="capitalize">{platformLabels[cp.platform] || cp.platform}</span>
                                  <span className="text-muted-foreground">: {cp.count}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="text-right shrink-0 bg-muted/40 rounded-xl px-3 py-1.5 border border-border/20">
                          <p className="text-sm font-extrabold text-foreground leading-none">{product.clicks}</p>
                          <p className="text-xs uppercase font-bold text-muted-foreground tracking-wider mt-0.5"><T>clicks</T></p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Platforms breakdown chart */}
            <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md overflow-hidden flex flex-col">
              <CardContent className="p-6 flex-1 flex flex-col justify-between">
                <h2 className="text-base font-bold mb-6 flex items-center gap-2">
                  <Send className="w-4.5 h-4.5 text-violet-500" />
                  <T>Distribution by channel</T>
                </h2>
                
                {data.platformBreakdown.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center py-20 text-center border border-dashed border-border/40 rounded-2xl bg-muted/5">
                    <Send className="w-8 h-8 text-muted-foreground/30 mb-3" />
                    <p className="text-sm font-bold text-foreground"><T>No posts</T></p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-[250px] leading-relaxed">
                      {t("Publish in the last {days} days to see the distribution.").replace("{days}", String(days))}
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center gap-8 flex-1">
                    
                    {/* SVG Donut Chart */}
                    <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                      <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90 drop-shadow-xs">
                        <circle cx="18" cy="18" r="15.9" fill="none" stroke="currentColor" strokeWidth="4.2" className="text-muted/20 dark:text-zinc-800" />
                        {(() => {
                          let offset = 0
                          return data.platformBreakdown.map((p) => {
                            const share = data.totalPlatformPublishes > 0 ? Math.round((p.count / data.totalPlatformPublishes) * 100) : 0
                            if (share === 0) return null
                            const color = platformColors[p.platform] || p.color
                            const circle = (
                              <circle
                                key={p.platform}
                                cx="18"
                                cy="18"
                                r="15.9"
                                fill="none"
                                stroke={color}
                                strokeWidth="4.2"
                                strokeDasharray={`${share} ${100 - share}`}
                                strokeDashoffset={`${-offset}`}
                                className="transition-all duration-1000 ease-out"
                                strokeLinecap="round"
                              />
                            )
                            offset += share
                            return circle
                          })
                        })()}
                      </svg>
                      <div className="absolute flex flex-col items-center">
                        <span className="text-2xl font-black tracking-tight">{data.totalPlatformPublishes}</span>
                        <span className="text-xs uppercase font-bold text-muted-foreground tracking-wider">Envios</span>
                      </div>
                    </div>

                    {/* Breakdown legend */}
                    <div className="w-full space-y-3.5">
                      {data.platformBreakdown.map((p) => {
                        const share = data.totalPlatformPublishes > 0 ? Math.round((p.count / data.totalPlatformPublishes) * 100) : 0
                        const color = platformColors[p.platform] || p.color
                        return (
                          <div key={p.platform} className="group">
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 bg-background border border-border/20" style={{ color }}>
                                  <PlatformIcon name={p.platform} size={14} />
                                </div>
                                <span className="font-semibold text-foreground/80">{platformLabels[p.platform] || p.platform}</span>
                              </div>
                              <div className="flex items-center gap-2 font-mono text-xs">
                                <span className="font-bold text-foreground">{p.count}</span>
                                <span className="text-muted-foreground font-semibold">({share}%)</span>
                              </div>
                            </div>
                            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                              <div 
                                className="h-full rounded-full transition-all duration-1000 ease-out" 
                                style={{ width: `${share}%`, backgroundColor: color }} 
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>

                  </div>
                )}
              </CardContent>
            </Card>

          </div>
        </div>
      )}
    </div>
  )
}
