"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { 
  Activity, 
  RefreshCw, 
  Wifi, 
  WifiOff, 
  Terminal, 
  AlertOctagon, 
  ShieldAlert, 
  CheckCircle,
  HelpCircle,
  Clock,
  ExternalLink,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Loader2

} from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"
import PlatformIcon from "@/components/platform-icon"
import { T, useT } from "@/components/ui/t"

interface PlatformDiagnose {
  platform: string
  name: string
  color: string
  enabled: boolean
  status: "online" | "offline" | "disabled"
  message: string
  latency: number
  updatedAt: string
}

interface MediaDiagnostics {
  proxyUrl: string
  proxyStatus: "online" | "offline" | "error"
  proxyMessage: string
  proxyLatency: number
  shopeeExtractStatus: "success" | "failed"
  shopeeExtractMessage: string
}

interface ErrorLog {
  id: string
  level: "critical" | "error" | "warning"
  message: string
  details: string | null
  source: string | null
  count: number
  timestamp: string
  execution?: {
    productName: string | null
    id: string
  } | null
}

interface StatsData {
  totalExecutions: number
  successRate: number
  failureRate: number
}

export default function DiagnosticsPage() {
  const t = useT()
  const [platforms, setPlatforms] = useState<PlatformDiagnose[]>([])
  const [errors, setErrors] = useState<ErrorLog[]>([])
  const [stats, setStats] = useState<StatsData>({ totalExecutions: 0, successRate: 0, failureRate: 0 })
  const [mediaDiagnostics, setMediaDiagnostics] = useState<MediaDiagnostics | null>(null)
  const [loading, setLoading] = useState(true)
  const [diagnosing, setDiagnosing] = useState(false)
  const [selectedError, setSelectedError] = useState<ErrorLog | null>(null)

  const runDiagnostics = async (showToast = false) => {
    setDiagnosing(true)
    try {
      const res = await api("/api/platforms/diagnose")
      if (res.ok) {
        const data = await res.json()
        setPlatforms(data.platforms || [])
        setErrors(data.errors || [])
        setStats(data.stats || { totalExecutions: 0, successRate: 0, failureRate: 0 })
        setMediaDiagnostics(data.mediaDiagnostics || null)
        if (showToast) toast.success("Auto-diagnóstico concluído com sucesso!")
      } else {
        toast.error("Falha ao obter relatório de diagnósticos.")
      }
    } catch {
      toast.error("Erro ao conectar à API de diagnósticos.")
    } finally {
      setLoading(false)
      setDiagnosing(false)
    }
  }

  useEffect(() => {
    runDiagnostics()
  }, [])

  // Sugestões de Resoluções Rápidas por Plataforma
  const getFixSuggestion = (platform: string, msg: string): string => {
    const defaultMsg = "Verifique as chaves e credenciais inseridas na aba de configurações."
    const fixes: Record<string, string> = {
      whatsapp: "Geralmente ocorre por Token do System User expirado ou Phone ID incorreto. Certifique-se de que o Token permanente foi gerado no Facebook Developer portal.",
      telegram: "O Bot Token pode estar incorreto, ou o chat_id (canal/grupo) não deu permissões administrativas ao bot. Envie um comando ao bot no canal e tente novamente.",
      instagram: "Verifique se a conta profissional do Instagram está vinculada corretamente à página do Facebook e se as permissões de mensagens estão autorizadas.",
      facebook: "Certifique-se de que o Token da Página possui permissões 'pages_messaging' e 'pages_manage_posts' ativas no Graph Explorer."
    }
    return fixes[platform] || defaultMsg
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Activity className="w-7 h-7 text-primary animate-pulse shrink-0" />
            <T>Connections and APIs Diagnostics</T>
          </h1>
        </div>

        <Button
          onClick={() => runDiagnostics(true)}
          disabled={diagnosing}
          className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs shadow-sm flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${diagnosing ? "animate-spin" : ""}`} />
          <T>Test connections now</T>
        </Button>
      </div>

      {/* Cartões de Métricas */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "Total submissions", value: stats.totalExecutions, icon: Activity, color: "text-blue-500", bg: "bg-blue-500/10" },
          { label: "Success rate", value: `${stats.successRate}%`, icon: CheckCircle, color: "text-emerald-500", bg: "bg-emerald-500/10" },
          { label: "Failure rate", value: `${stats.failureRate}%`, icon: AlertTriangle, color: "text-red-500", bg: "bg-red-500/10" },
        ].map((stat, i) => (
          <div key={i} className="flex items-center gap-3.5 p-4 rounded-xl border border-border/40 bg-card/45 backdrop-blur-md shadow-sm">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${stat.bg} ${stat.color}`}>
              <stat.icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{t(stat.label)}</p>
              <p className="text-2xl font-black tracking-tight text-foreground mt-0.5">
                {stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Lado Esquerdo: Saúde das Plataformas (7 Colunas) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card de Diagnóstico do Proxy e Extração de Vídeo */}
          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md">
            <CardContent className="p-5 space-y-4">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block border-b border-border/30 pb-2">
                <T>Media Engine & Extraction Status (Shopee)</T>
              </span>

              {loading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : mediaDiagnostics ? (
                <div className="space-y-4">
                  {/* Status do Proxy de Vídeo */}
                  <div className="p-4 rounded-xl border border-border/20 bg-muted/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                          <Activity className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs font-black text-foreground block">
                            <T>Local Video Proxy</T>
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Serviço: {mediaDiagnostics.proxyUrl} {mediaDiagnostics.proxyStatus === "online" && `| Latência: ${mediaDiagnostics.proxyLatency}ms`}
                          </span>
                        </div>
                      </div>

                      <Badge 
                        variant="outline"
                        className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 ${
                          mediaDiagnostics.proxyStatus === "online"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                            : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20"
                        }`}
                      >
                        {mediaDiagnostics.proxyStatus === "online" ? (
                          <>
                            <Wifi className="w-3 h-3" />
                            Online
                          </>
                        ) : (
                          <>
                            <WifiOff className="w-3 h-3" />
                            Offline
                          </>
                        )}
                      </Badge>
                    </div>

                    <div className="p-2.5 rounded-lg bg-black/20 text-xs font-mono text-foreground/80 break-all border border-border/10">
                      {mediaDiagnostics.proxyMessage}
                    </div>

                    {mediaDiagnostics.proxyStatus !== "online" && (
                      <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/10 space-y-1">
                        <span className="text-xs font-bold text-amber-500 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" />
                          ALERTA DO SISTEMA:
                        </span>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          O proxy local é responsável por burlar o antibot da Shopee simulando um navegador real. Sem ele, a aplicação não consegue extrair vídeos nem a lista secundária de imagens. Verifique se o serviço do proxy (porta 3002) está rodando na VPS.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Status da Extração Shopee */}
                  <div className="p-4 rounded-xl border border-border/20 bg-muted/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                          <Terminal className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs font-black text-foreground block">
                            <T>Shopee Video Extraction</T>
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Teste automatizado com anúncio "Cola de Sapateiro"
                          </span>
                        </div>
                      </div>

                      <Badge 
                        variant="outline"
                        className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 ${
                          mediaDiagnostics.shopeeExtractStatus === "success"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                            : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20"
                        }`}
                      >
                        {mediaDiagnostics.shopeeExtractStatus === "success" ? (
                          <>
                            <CheckCircle className="w-3 h-3" />
                            <T>Success</T>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-3 h-3" />
                            <T>Failed</T>
                          </>
                        )}
                      </Badge>
                    </div>

                    <div className="p-2.5 rounded-lg bg-black/20 text-xs font-mono text-foreground/80 break-all border border-border/10">
                      {mediaDiagnostics.shopeeExtractMessage}
                    </div>

                    {mediaDiagnostics.shopeeExtractStatus !== "success" && mediaDiagnostics.proxyStatus === "online" && (
                      <div className="p-3 rounded-lg bg-red-500/5 border border-red-500/10 space-y-1">
                        <span className="text-xs font-bold text-red-500 flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" />
                          <T>ANTIBOT BLOCK OR AD WITHOUT VIDEO:</T>
                        </span>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          O proxy está respondendo, mas a extração do vídeo falhou. Isso pode indicar que o anúncio de teste não possui vídeo cadastrado, ou que as assinaturas do navegador no proxy foram bloqueadas pela Shopee (Antibot ativado no Cloudflare).
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-sm text-zinc-500 text-center py-4">
                  <T>No media diagnostics data available.</T>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md">
            <CardContent className="p-5 space-y-4">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block border-b border-border/30 pb-2">
                <T>Integration Channels Status</T>
              </span>

              {loading ? (
                <div className="flex items-center justify-center py-20">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              ) : (
                <div className="space-y-4">
                  {platforms.map((plat) => {
                    const isOnline = plat.status === "online"
                    const isDisabled = plat.status === "disabled"
                    
                    return (
                      <div 
                        key={plat.platform} 
                        className="p-4 rounded-xl border border-border/20 bg-muted/5 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          {/* Nome & Ícone */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div 
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0 shadow-2xs"
                              style={{ backgroundColor: plat.color }}
                            >
                              <PlatformIcon name={plat.platform} className="w-4.5 h-4.5" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-xs font-black text-foreground block capitalize">
                                {plat.name}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                Latência: {isOnline ? `${plat.latency}ms` : "---"}
                              </span>
                            </div>
                          </div>

                          {/* Status Badge */}
                          <Badge 
                            variant="outline"
                            className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase tracking-wider flex items-center gap-1 shrink-0 ${
                              isOnline
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                                : isDisabled
                                ? "bg-zinc-500/10 text-zinc-500 border-zinc-500/20"
                                : "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20"
                            }`}
                          >
                            {isOnline ? (
                              <>
                                <Wifi className="w-3 h-3" />
                                Online
                              </>
                            ) : isDisabled ? (
                              <>
                                <WifiOff className="w-3 h-3" />
                                Inativo
                              </>
                            ) : (
                              <>
                                <WifiOff className="w-3 h-3" />
                                Offline
                              </>
                            )}
                          </Badge>
                        </div>

                        {/* Mensagem Técnica */}
                        <div className="p-2.5 rounded-lg bg-black/20 text-xs font-mono text-foreground/80 break-all border border-border/10">
                          {plat.message}
                        </div>

                        {/* Sugestão de Fix se estiver Offline */}
                        {plat.status === "offline" && (
                          <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/10 space-y-1.5">
                            <span className="text-xs font-bold text-amber-500 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              <T>REPAIR RECOMMENDATION:</T>
                            </span>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                              {getFixSuggestion(plat.platform, plat.message)}
                            </p>
                            <Link href="/settings/platforms" className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline pt-0.5">
                              <T>Adjust Settings</T>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Lado Direito: Terminal de Logs de Erro (5 Colunas) */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md flex flex-col h-[520px]">
            <CardContent className="p-4 flex flex-col h-full space-y-3">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5 border-b border-border/30 pb-2">
                <Terminal className="w-4 h-4 text-primary" />
                <T>System Error Console</T>
              </span>

              {/* Console de Terminal de Logs */}
              <div className="flex-1 bg-black/95 rounded-xl border border-border/20 p-3 overflow-y-auto font-mono text-xs space-y-2.5 text-zinc-300 scrollbar-thin scrollbar-thumb-zinc-800">
                {errors.length === 0 ? (
                  <div className="text-zinc-500 text-center py-40">
                    -- Sem registros de erros recentes --
                  </div>
                ) : (
                  errors.map((err) => {
                    const isCritical = err.level === "critical"
                    const isWarning = err.level === "warning"
                    const color = isCritical ? "text-red-500" : isWarning ? "text-amber-500" : "text-red-400"
                    
                    return (
                      <div 
                        key={err.id}
                        onClick={() => setSelectedError(err)}
                        className="group border-b border-zinc-900 pb-2 cursor-pointer hover:bg-zinc-900/40 p-1 rounded transition"
                      >
                        <div className="flex items-center justify-between">
                          <span className={`font-bold ${color}`}>
                            [{err.level.toUpperCase()}]
                          </span>
                          <span className="text-zinc-500 text-xs">
                            {new Date(err.timestamp).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        
                        {err.source && (
                          <span className="text-primary text-xs font-bold block mt-0.5">
                            Fonte: {err.source} {err.execution?.productName ? `(${err.execution.productName})` : ""}
                          </span>
                        )}
                        
                        <p className="text-zinc-300 mt-1 break-words group-hover:text-white transition">
                          {err.message}
                        </p>
                      </div>
                    )
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>

      </div>

      {/* Modal de Detalhes do Erro */}
      {selectedError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-xl border border-border/40 bg-card/90 backdrop-blur-xl shadow-2xl rounded-2xl overflow-hidden p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-border/30 pb-3">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-500" />
                <T>Error Log Details</T>
              </h3>
              <Button variant="ghost" size="icon" onClick={() => setSelectedError(null)} className="w-8 h-8 rounded-lg">
                &times;
              </Button>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-muted-foreground block">Gravidade:</span>
                  <Badge variant="destructive" className="capitalize text-xs font-bold mt-0.5">
                    {selectedError.level}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground block"><T>Date/Time:</T></span>
                  <span className="text-foreground font-semibold block mt-0.5">
                    {new Date(selectedError.timestamp).toLocaleString("pt-BR")}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block"><T>Channel/Source:</T></span>
                  <span className="text-foreground font-semibold block mt-0.5 capitalize">
                    {selectedError.source || "Sistema"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block"><T>Occurrences:</T></span>
                  <span className="text-foreground font-semibold block mt-0.5">
                    {selectedError.count}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-xs text-muted-foreground block"><T>Message:</T></span>
                <p className="text-xs text-foreground p-3 bg-muted/10 border border-border/20 rounded-xl font-medium leading-relaxed">
                  {selectedError.message}
                </p>
              </div>

              {selectedError.details && (
                <div className="space-y-1">
                  <span className="text-xs text-muted-foreground block"><T>Execution stack (stacktrace):</T></span>
                  <pre className="text-xs text-zinc-300 p-3 bg-black rounded-xl overflow-x-auto max-h-[180px] font-mono scrollbar-thin">
                    {selectedError.details}
                  </pre>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-border/30">
              <Button onClick={() => setSelectedError(null)} className="rounded-xl text-xs px-5">
                Fechar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
