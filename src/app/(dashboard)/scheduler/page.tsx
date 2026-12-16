"use client"

import { useState, useEffect, Suspense } from "react"
import { T, useT } from "@/components/ui/t"
import { useSearchParams, useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { 
  Calendar as CalendarIcon, 
  Clock, 
  Plus, 
  Trash2, 
  ChevronLeft, 
  ChevronRight, 
  Loader2, 
  TrendingUp, 
  Check, 
  Radio, 
  Send,
  AlertTriangle,
  Play
} from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"
import PlatformIcon from "@/components/platform-icon"

interface ScheduledPost {
  id: string
  productUrl: string
  productName: string | null
  productImage: string | null
  platforms: string[]
  scheduledFor: string
  status: "pending" | "executed" | "failed" | "running"
  executionId: string | null
  createdAt: string
}

function SchedulerContent() {
  const t = useT()
  const router = useRouter()
  const searchParams = useSearchParams()
  
  // Parâmetros vindos do Estúdio de Mídia
  const queryUrl = searchParams.get("url") || ""
  const queryName = searchParams.get("name") || ""
  const queryImage = searchParams.get("image") || ""

  const [posts, setPosts] = useState<ScheduledPost[]>([])
  const [loading, setLoading] = useState(true)
  const [currentDate, setCurrentDate] = useState(new Date())
  
  // Form de Agendamento
  const [showAddModal, setShowAddModal] = useState(false)
  const [productUrl, setProductUrl] = useState("")
  const [productName, setProductName] = useState("")
  const [productImage, setProductImage] = useState("")
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([])
  const [scheduledDate, setScheduledDate] = useState("")
  const [scheduledTime, setScheduledTime] = useState("12:00")
  const [submitting, setSubmitting] = useState(false)
  const [extracting, setExtracting] = useState(false)

  // Status de processamento do Cron Manual
  const [runningCron, setRunningCron] = useState(false)

  // Opções de canais cadastrados
  const [availablePlatforms, setAvailablePlatforms] = useState<string[]>([])

  // Pré-preencher se vier dados da query string
  useEffect(() => {
    if (queryUrl) {
      setProductUrl(queryUrl)
      setProductName(queryName)
      setProductImage(queryImage)
      
      // Abre o modal pré-selecionando a data atual
      const todayStr = new Date().toISOString().split("T")[0]
      setScheduledDate(todayStr)
      setShowAddModal(true)
    }
  }, [queryUrl, queryName, queryImage])

  // Buscar posts e plataformas habilitadas
  const fetchScheduledData = async () => {
    setLoading(true)
    try {
      const [schedRes, platRes] = await Promise.all([
        api("/api/scheduler"),
        api("/api/platforms")
      ])

      if (schedRes.ok) {
        const data = await schedRes.json()
        setPosts(data)
      }
      if (platRes.ok) {
        const plats = await platRes.json()
        setAvailablePlatforms(plats.filter((p: any) => p.enabled).map((p: any) => p.platform))
        setSelectedPlatforms(plats.filter((p: any) => p.enabled).map((p: any) => p.platform))
      }
    } catch {
      toast.error("Erro ao carregar dados do agendador.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchScheduledData()
  }, [])

  // Extrair info do produto dentro do modal
  const handleExtractInModal = async () => {
    if (!productUrl) return
    setExtracting(true)
    try {
      const res = await api("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: productUrl }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.success) {
          setProductName(data.productName)
          setProductImage(data.imageUrl)
          toast.success("Produto identificado!")
        }
      }
    } catch {
      toast.error(t("Failed to extract product."))
    } finally {
      setExtracting(false)
    }
  }

  // Criar agendamento
  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!productUrl || selectedPlatforms.length === 0 || !scheduledDate || !scheduledTime) {
      toast.error(t("Fill in all required fields."))
      return
    }

    setSubmitting(true)
    const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}:00`)

    try {
      const res = await api("/api/scheduler", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productUrl,
          productName: productName || null,
          productImage: productImage || null,
          platforms: selectedPlatforms,
          scheduledFor: scheduledDateTime.toISOString(),
        }),
      })

      if (res.ok) {
        toast.success("Post agendado com sucesso!")
        setShowAddModal(false)
        // Reset form
        setProductUrl("")
        setProductName("")
        setProductImage("")
        // Limpar parâmetros da URL sem recarregar a página
        router.replace("/scheduler")
        fetchScheduledData()
      } else {
        const err = await res.json()
        toast.error(err.error || "Falha ao agendar.")
      }
    } catch {
      toast.error("Erro ao conectar à API.")
    } finally {
      setSubmitting(false)
    }
  }

  // Deletar agendamento
  const handleDelete = async (id: string) => {
    const confirm = window.confirm("Deseja realmente excluir este agendamento?")
    if (!confirm) return

    try {
      const res = await api(`/api/scheduler?id=${id}`, {
        method: "DELETE",
      })

      if (res.ok) {
        toast.success("Agendamento excluído!")
        fetchScheduledData()
      } else {
        toast.error("Erro ao excluir agendamento.")
      }
    } catch {
      toast.error("Falha na chamada de API.")
    }
  }

  // Forçar execução imediata do cron de vencidos
  const handleTriggerCron = async () => {
    setRunningCron(true)
    try {
      const res = await api("/api/cron/execute-scheduled")
      if (res.ok) {
        const data = await res.json()
        toast.success(data.message || "Cron disparado com sucesso!")
        fetchScheduledData()
      } else {
        toast.error("Erro ao executar cron de postagens.")
      }
    } catch {
      toast.error("Erro ao conectar à API do cron.")
    } finally {
      setRunningCron(false)
    }
  }

  // Navegação do Calendário
  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))
  }

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))
  }

  // Auxiliares de Datas
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const days = new Date(year, month + 1, 0).getDate()
    
    const result = []
    // Preencher dias vazios no início (alinhamento da semana)
    const firstDayIndex = new Date(year, month, 1).getDay()
    for (let i = 0; i < firstDayIndex; i++) {
      result.push(null)
    }
    
    // Preencher dias reais
    for (let d = 1; d <= days; d++) {
      result.push(new Date(year, month, d))
    }
    return result
  }

  const days = getDaysInMonth(currentDate)
  const monthNames = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ]

  // Horários de pico recomendados (Mock do AI Helper)
  const peakHours = ["12:00", "18:30", "20:45"]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <CalendarIcon className="w-7 h-7 text-primary shrink-0" />
            <T>Smart Scheduler</T>
          </h1>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto sm:shrink-0">
          <Button
            onClick={handleTriggerCron}
            disabled={runningCron}
            variant="outline"
            className="rounded-xl border-border/40 text-xs font-semibold shadow-xs"
          >
            {runningCron ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
            ) : (
              <Play className="w-3.5 h-3.5 mr-1.5" />
            )}
            <T>Process due posts</T>
          </Button>
          <Button
            onClick={() => {
              setScheduledDate(new Date().toISOString().split("T")[0])
              setShowAddModal(true)
            }}
            className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs shadow-sm flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <T>Schedule campaign</T>
          </Button>
        </div>
      </div>

      {/* Grid Principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Lado Esquerdo: Calendário (8 Colunas) */}
        <Card className="lg:col-span-8 border-border/40 bg-card/45 backdrop-blur-md shadow-md">
          <CardContent className="p-5 space-y-4">
            
            {/* Cabeçalho do Calendário */}
            <div className="flex items-center justify-between border-b border-border/30 pb-3">
              <span className="text-sm font-bold text-foreground">
                {monthNames[currentDate.getMonth()]} de {currentDate.getFullYear()}
              </span>
              <div className="flex gap-1.5">
                <Button variant="ghost" size="icon" onClick={prevMonth} className="w-8 h-8 rounded-lg">
                  <ChevronLeft className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                </Button>
                <Button variant="ghost" size="icon" onClick={nextMonth} className="w-8 h-8 rounded-lg">
                  <ChevronRight className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                </Button>
              </div>
            </div>

            {/* Dias da Semana */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-black text-muted-foreground uppercase tracking-widest py-1">
              {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map(day => (
                <div key={day} className="py-1">{day}</div>
              ))}
            </div>

            {/* Dias do Mês */}
            {loading ? (
              <div className="flex items-center justify-center py-40">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1.5">
                {days.map((day, idx) => {
                  if (!day) return <div key={`empty-${idx}`} className="aspect-square bg-muted/5 rounded-xl border border-transparent" />
                  
                  const isToday = new Date().toDateString() === day.toDateString()
                  const dayStr = day.toISOString().split("T")[0]
                  
                  // Filtrar posts do dia
                  const dayPosts = posts.filter(post => {
                    const postDate = new Date(post.scheduledFor).toISOString().split("T")[0]
                    return postDate === dayStr
                  })

                  return (
                    <div 
                      key={dayStr}
                      onClick={() => {
                        setScheduledDate(dayStr)
                        setShowAddModal(true)
                      }}
                      className={`aspect-square p-2.5 rounded-xl border flex flex-col justify-between transition-all cursor-pointer relative overflow-hidden group ${
                        isToday 
                          ? "bg-primary/5 border-primary shadow-[0_0_15px_rgba(249,115,22,0.15)] text-primary font-bold" 
                          : "border-border/20 bg-muted/5 hover:bg-muted/10 text-foreground"
                      }`}
                    >
                      {/* Número do Dia */}
                      <span className="text-xs font-black self-start">{day.getDate()}</span>

                      {/* Lista de Marcadores de Posts do Dia */}
                      {dayPosts.length > 0 && (
                        <div className="flex flex-col gap-1 w-full max-h-[70%] overflow-hidden mt-1.5">
                          {dayPosts.slice(0, 3).map((post) => (
                            <div 
                              key={post.id}
                              title={`${post.productName || "Sem Nome"} (${post.status})`}
                              className={`text-xs px-1 py-0.5 rounded truncate font-semibold border flex items-center justify-between gap-1 ${
                                post.status === "executed" 
                                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" 
                                  : post.status === "failed" 
                                  ? "bg-red-500/10 text-red-500 border-red-500/20"
                                  : "bg-orange-500/10 text-orange-500 border-orange-500/20"
                              }`}
                            >
                              <span className="truncate flex-1">
                                {new Date(post.scheduledFor).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })} {post.productName || "Produto"}
                              </span>
                            </div>
                          ))}
                          {dayPosts.length > 3 && (
                            <span className="text-xs text-muted-foreground font-bold text-center">
                              +{dayPosts.length - 3} mais
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Lado Direito: Próximas Publicações & AI Peak Hours (4 Colunas) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Horários de Pico (IA Helper) */}
          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-1.5 border-b border-border/30 pb-2">
                <TrendingUp className="w-4.5 h-4.5 text-emerald-500" />
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  <T>Suggested peak times (AI)</T>
                </span>
              </div>
              
              <p className="text-xs text-muted-foreground leading-relaxed">
                <T>Based on your feed clicks and global conversion rates, schedule posts in these time windows:</T>
              </p>

              <div className="flex gap-2 flex-wrap">
                {peakHours.map(hour => (
                  <Badge 
                    key={hour} 
                    variant="outline" 
                    className="rounded-full px-2.5 py-1 text-xs border-emerald-500/20 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 cursor-pointer hover:bg-emerald-500/10 transition"
                    onClick={() => {
                      setScheduledTime(hour)
                      setScheduledDate(new Date().toISOString().split("T")[0])
                      setShowAddModal(true)
                    }}
                  >
                    <Clock className="w-3 h-3" />
                    {hour}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Fila de Postagens Futuras */}
          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md flex flex-col h-[400px]">
            <CardContent className="p-4 flex flex-col h-full space-y-3">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider border-b border-border/30 pb-2">
                Fila de Agendamento
              </span>

              <div className="flex-1 overflow-y-auto space-y-3.5 pr-1">
                {posts.filter(p => p.status === "pending").length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center space-y-1">
                    <Clock className="w-7 h-7 text-muted-foreground/35 animate-pulse" />
                    <p className="text-xs text-muted-foreground"><T>No pending posts in the queue.</T></p>
                  </div>
                ) : (
                  posts.filter(p => p.status === "pending").map((post) => (
                    <div 
                      key={post.id}
                      className="flex items-start gap-2.5 p-2 rounded-xl border border-border/20 bg-muted/5 hover:bg-muted/10 transition duration-150"
                    >
                      <div className="w-9 h-9 rounded-lg overflow-hidden border border-border/20 bg-muted flex items-center justify-center shrink-0">
                        {post.productImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={post.productImage} alt="Thumb" className="w-full h-full object-cover" />
                        ) : "🛍️"}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-foreground truncate">{post.productName || "Produto Shopee"}</p>
                        <div className="flex items-center gap-1.5 mt-0.5 text-xs text-muted-foreground">
                          <span className="font-semibold text-primary/80 flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" />
                            {new Date(post.scheduledFor).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })}
                          </span>
                        </div>
                      </div>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(post.id)}
                        className="w-7 h-7 text-muted-foreground hover:text-destructive shrink-0 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      {/* Modal de Adicionar Agendamento */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg border border-border/40 bg-card/90 backdrop-blur-xl shadow-2xl rounded-2xl overflow-hidden p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-border/30 pb-3">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <CalendarIcon className="w-5 h-5 text-primary" />
                <T>Schedule a new post</T>
              </h3>
              <Button variant="ghost" size="icon" onClick={() => setShowAddModal(false)} className="w-8 h-8 rounded-lg">
                &times;
              </Button>
            </div>

            <form onSubmit={handleCreateSchedule} className="space-y-4">
              {/* URL */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground/80 block"><T>Shopee product link *</T></label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder={t("Paste the Shopee link...")}
                    value={productUrl}
                    onChange={(e) => setProductUrl(e.target.value)}
                    required
                    className="rounded-xl border-border/40 bg-muted/20 text-xs"
                  />
                  <Button 
                    type="button" 
                    onClick={handleExtractInModal} 
                    disabled={extracting || !productUrl}
                    className="rounded-xl font-bold bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm text-xs"
                  >
                    {extracting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : t("Extract")}
                  </Button>
                </div>
              </div>

              {/* Informações Auxiliares (se extraídas) */}
              {productName && (
                <div className="flex items-center gap-2.5 p-2 rounded-xl border border-border/30 bg-muted/5">
                  <div className="w-10 h-10 rounded-lg overflow-hidden border border-border/20 shrink-0 bg-muted flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={productImage} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-foreground truncate">{productName}</p>
                  </div>
                </div>
              )}

              {/* Data & Hora */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground/80 block"><T>Send date *</T></label>
                  <Input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    required
                    className="rounded-xl border-border/40 bg-muted/20 text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-foreground/80 block"><T>Send time *</T></label>
                  <Input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    required
                    className="rounded-xl border-border/40 bg-muted/20 text-xs"
                  />
                </div>
              </div>

              {/* Plataformas */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-foreground/80 block"><T>Target platforms *</T></label>
                {availablePlatforms.length === 0 ? (
                  <div className="text-xs text-muted-foreground p-3 border border-dashed border-border/30 rounded-xl flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <T>No platform enabled. Enable one in Settings.</T>
                  </div>
                ) : (
                  <div className="flex gap-2 flex-wrap">
                    {availablePlatforms.map((plat) => {
                      const isSelected = selectedPlatforms.includes(plat)
                      return (
                        <button
                          key={plat}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedPlatforms(selectedPlatforms.filter(p => p !== plat))
                            } else {
                              setSelectedPlatforms([...selectedPlatforms, plat])
                            }
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 border rounded-xl text-xs font-bold transition-all ${
                            isSelected
                              ? "bg-primary/10 border-primary text-primary"
                              : "border-border/20 hover:bg-muted/10 text-muted-foreground"
                          }`}
                        >
                          <PlatformIcon name={plat} className="w-3.5 h-3.5" />
                          <span className="capitalize">{plat.replace("-shorts", "")}</span>
                          {isSelected && <Check className="w-3 h-3 text-primary ml-1" />}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Botões do Modal */}
              <div className="flex justify-end gap-2 pt-2 border-t border-border/30">
                <Button 
                  type="button" 
                  variant="ghost" 
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl text-xs"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={submitting || selectedPlatforms.length === 0}
                  className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs shadow-sm"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Agendar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default function SchedulerPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center py-40">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    }>
      <SchedulerContent />
    </Suspense>
  )
}
