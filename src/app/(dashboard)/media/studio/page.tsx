"use client"

import { useState, useEffect, useRef } from "react"
import { T, useT } from "@/components/ui/t"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { 
  Sparkles, 
  Music, 
  Image as ImageIcon, 
  Maximize2, 
  Send, 
  Calendar, 
  Play, 
  Pause, 
  Volume2, 
  Loader2, 
  ChevronRight, 
  FileVideo, 
  Compass,
  ArrowRight
} from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"

interface MediaAsset {
  id: string
  name: string
  storageKey: string
  dimensions?: string
  duration?: string
}

interface PreviewData {
  productName: string
  price: number
  imageUrl: string
  images: string[]
  shortLink: string
}

export default function MediaStudioPage() {
  const t = useT()
  const router = useRouter()
  const [productUrl, setProductUrl] = useState("")
  const [extracting, setExtracting] = useState(false)
  const [product, setProduct] = useState<PreviewData | null>(null)
  
  // Assets do usuário
  const [overlays, setOverlays] = useState<MediaAsset[]>([])
  const [musics, setMusics] = useState<MediaAsset[]>([])
  const [loadingAssets, setLoadingAssets] = useState(true)

  // Seleções do Estúdio
  const [selectedOverlay, setSelectedOverlay] = useState<MediaAsset | null>(null)
  const [selectedMusic, setSelectedMusic] = useState<MediaAsset | null>(null)
  const [aspectRatio, setAspectRatio] = useState<"original" | "9-16" | "1-1" | "16-9">("9-16")
  
  // Status de Play/Música
  const [isPlaying, setIsPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  // Status de Renderização
  const [rendering, setRendering] = useState(false)
  const [renderProgress, setRenderProgress] = useState(0)
  const [renderStep, setRenderStep] = useState("")
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null)

  // Carregar assets do usuário
  useEffect(() => {
    async function loadAssets() {
      try {
        const [ovRes, muRes] = await Promise.all([
          api("/api/media?type=overlay"),
          api("/api/media?type=music")
        ])
        
        if (ovRes.ok) {
          const ovData = await ovRes.json()
          setOverlays(ovData.assets || [])
          if (ovData.assets?.length > 0) setSelectedOverlay(ovData.assets[0])
        }
        if (muRes.ok) {
          const muData = await muRes.json()
          setMusics(muData.assets || [])
          if (muData.assets?.length > 0) setSelectedMusic(muData.assets[0])
        }
      } catch (err) {
        console.error("Erro ao carregar mídias", err)
        toast.error("Não foi possível carregar seus overlays e músicas.")
      } finally {
        setLoadingAssets(false)
      }
    }

    loadAssets()
  }, [])

  // Gerenciar reprodução da música
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      setIsPlaying(false)
    }

    if (selectedMusic) {
      audioRef.current = new Audio(`/api/media/serve?file=${selectedMusic.storageKey}`)
      audioRef.current.loop = true
      audioRef.current.onplay = () => setIsPlaying(true)
      audioRef.current.onpause = () => setIsPlaying(false)
    }

    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
      }
    }
  }, [selectedMusic])

  const togglePlayMusic = () => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
    } else {
      audioRef.current.play().catch(() => {
        toast.error("Falha ao tocar a prévia de áudio.")
      })
    }
  }

  // Extrair informações do produto
  const handleExtract = async () => {
    if (!productUrl) return
    setExtracting(true)
    setProduct(null)
    setRenderedVideoUrl(null)
    
    try {
      const res = await api("/api/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: productUrl }),
      })
      
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Erro ao obter detalhes do produto.")
      }
      
      const data = await res.json()
      if (data.success) {
        setProduct(data)
        toast.success("Dados do produto extraídos com sucesso!")
      } else {
        throw new Error("Resposta sem sucesso")
      }
    } catch (err: any) {
      toast.error(err.message || "Erro de conexão com o painel.")
    } finally {
      setExtracting(false)
    }
  }

  // Simular Processamento de Mídia
  const handleRender = () => {
    if (!product) {
      toast.error("Por favor, extraia um produto antes de gerar a mídia.")
      return
    }
    setRendering(true)
    setRenderProgress(0)
    setRenderedVideoUrl(null)

    const steps = [
      { progress: 10, label: "<T>Extracting high-definition images from Shopee...</T>" },
      { progress: 30, label: "<T>Rendering smart transitions and Ken Burns zoom...</T>" },
      { progress: 55, label: "<T>Synthesizing the ad overlay...</T>" },
      { progress: 75, label: "<T>Merging the soundtrack and equalizing audio...</T>" },
      { progress: 95, label: "<T>Finishing MP4 encoding...</T>" },
      { progress: 100, label: "<T>Media rendered successfully!</T>" }
    ]

    let currentStepIndex = 0
    
    const interval = setInterval(() => {
      if (currentStepIndex < steps.length) {
        const step = steps[currentStepIndex]
        setRenderStep(step.label)
        setRenderProgress(step.progress)
        currentStepIndex++
      } else {
        clearInterval(interval)
        setRendering(false)
        setRenderedVideoUrl(product.imageUrl) // Usamos o link original para simular o resultado
        toast.success("Mídia do Estúdio compilada com sucesso!")
      }
    }, 1200)
  }

  const handlePublishNow = async () => {
    if (!product) return
    
    const confirmPublish = window.confirm("Deseja publicar este produto agora nas plataformas ativas?")
    if (!confirmPublish) return

    toast.info("Iniciando publicação. Acompanhe na War Room...")
    try {
      const res = await api("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: productUrl,
          platforms: undefined // Executa nas habilitadas
        })
      })
      if (res.ok) {
        toast.success("Post enviado para a fila de processamento!")
        router.push("/")
      } else {
        toast.error("Falha ao agendar publicação.")
      }
    } catch {
      toast.error("Erro ao conectar à API.")
    }
  }

  const handleScheduleRedirect = () => {
    router.push(`/scheduler?url=${encodeURIComponent(productUrl)}&name=${encodeURIComponent(product?.productName || "")}&image=${encodeURIComponent(product?.imageUrl || "")}`)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
          <Sparkles className="w-7 h-7 text-primary animate-pulse shrink-0" />
          <T>Advanced Media Studio</T>
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Coluna de Configuração - Lado Esquerdo (7 Colunas) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Seção 1: Captura de Produto */}
          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md">
            <CardContent className="p-5 space-y-4">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                <T>Step 1: Get the ad data</T>
              </span>
              <div className="flex gap-2">
                <Input
                  type="text"
                  placeholder={t("Paste the Shopee product link (e.g. https://shope.ee/...)")}
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  className="rounded-xl border-border/40 bg-muted/20"
                />
                <Button 
                  onClick={handleExtract} 
                  disabled={extracting || !productUrl}
                  className="rounded-xl font-bold bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm shrink-0"
                >
                  {extracting ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                  ) : t("Extract")}
                </Button>
              </div>

              {product && (
                <div className="flex items-center gap-3.5 p-3 rounded-xl border border-border/30 bg-muted/10">
                  <div className="w-14 h-14 rounded-lg overflow-hidden border border-border/20 shrink-0 bg-muted flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={product.imageUrl} alt="<T>Ad</T>" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-foreground truncate">{product.productName}</p>
                    <p className="text-xs font-semibold text-emerald-500 mt-0.5">
                      R$ {product.price.toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Seção 2: Edição e Personalização */}
          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md">
            <CardContent className="p-5 space-y-5">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                <T>Step 2: Customize media</T>
              </span>

              {/* Proporção */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground/80 block"><T>Canvas ratio</T></label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: "original", label: "Original" },
                    { id: "9-16", label: "Stories (9:16)" },
                    { id: "1-1", label: "Feed (1:1)" },
                    { id: "16-9", label: "Wide (16:9)" }
                  ].map((aspect) => (
                    <button
                      key={aspect.id}
                      onClick={() => setAspectRatio(aspect.id as any)}
                      className={`py-2 text-xs font-semibold border rounded-xl transition-all ${
                        aspectRatio === aspect.id
                          ? "bg-primary/10 border-primary text-primary"
                          : "border-border/40 hover:bg-muted/30 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {aspect.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Seletor de Overlay */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-foreground/80 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-primary" />
                    <T>Price overlay</T>
                  </label>
                  <span className="text-xs text-muted-foreground font-semibold">
                    {overlays.length} {t("available")}
                  </span>
                </div>
                
                {loadingAssets ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : overlays.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2">
                    <T>No overlay available. Upload on the media page.</T>
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {overlays.map((ov) => (
                      <button
                        key={ov.id}
                        onClick={() => setSelectedOverlay(ov)}
                        className={`p-2 border rounded-xl flex flex-col items-center text-center transition-all ${
                          selectedOverlay?.id === ov.id
                            ? "bg-primary/10 border-primary text-primary"
                            : "border-border/20 hover:bg-muted/10 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {ov.storageKey.match(/\.(mp4|webm|mov|ogg|avi|mkv)$/i) ? (
                          <video 
                            src={`/api/media/serve?file=${ov.storageKey}`} 
                            className="w-12 h-8 object-contain rounded mb-1.5"
                            muted
                            loop
                            autoPlay
                            playsInline
                          />
                        ) : (
                          <img 
                            src={`/api/media/serve?file=${ov.storageKey}`} 
                            alt={ov.name} 
                            className="w-12 h-8 object-contain rounded mb-1.5"
                          />
                        )}
                        <span className="text-xs font-bold truncate w-full">{ov.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Seletor de Música */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-foreground/80 flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-violet-500" />
                    <T>Background soundtrack</T>
                  </label>
                  <span className="text-xs text-muted-foreground font-semibold">
                    {musics.length} {t("available")}
                  </span>
                </div>

                {loadingAssets ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                ) : musics.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2">
                    <T>No music available. Upload on the media page.</T>
                  </p>
                ) : (
                  <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                    {musics.map((music) => (
                      <div
                        key={music.id}
                        onClick={() => setSelectedMusic(music)}
                        className={`flex items-center justify-between p-2.5 border rounded-xl transition-all cursor-pointer ${
                          selectedMusic?.id === music.id
                            ? "bg-primary/10 border-primary text-primary"
                            : "border-border/10 hover:bg-muted/10 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Music className="w-4 h-4 text-muted-foreground shrink-0" />
                          <span className="text-xs font-bold truncate">{music.name}</span>
                        </div>
                        
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs font-semibold px-2 py-0.5 bg-muted rounded-full">
                            {music.duration || "0:30"}
                          </span>
                          {selectedMusic?.id === music.id && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={(e) => {
                                e.stopPropagation()
                                togglePlayMusic()
                              }}
                              className="w-7 h-7 rounded-lg hover:bg-muted"
                            >
                              {isPlaying ? (
                                <Pause className="w-3.5 h-3.5 text-primary" />
                              ) : (
                                <Play className="w-3.5 h-3.5 text-primary" />
                              )}
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Seção 3: Compilar Mídia */}
          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md">
            <CardContent className="p-5 flex flex-col items-center text-center space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-foreground"><T>Generate studio render</T></h3>
                <p className="text-xs text-muted-foreground">
                  <T>Combine the product image/video with the overlay and the selected soundtrack into a dynamic video.</T>
                </p>
              </div>

              {rendering ? (
                <div className="w-full space-y-2.5">
                  <div className="flex justify-between items-center text-xs text-muted-foreground font-semibold">
                    <span>{renderStep}</span>
                    <span>{renderProgress}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2 overflow-hidden border border-border/20">
                    <div 
                      className="bg-gradient-to-r from-primary to-orange-500 h-full rounded-full transition-all duration-300"
                      style={{ width: `${renderProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <Button 
                  onClick={handleRender} 
                  disabled={!product}
                  className="rounded-xl w-full font-bold bg-gradient-to-r from-primary to-orange-500 hover:from-primary/95 hover:to-orange-500/95 text-white shadow-md flex items-center justify-center gap-2"
                >
                  <FileVideo className="w-4.5 h-4.5" />
                  <T>Generate campaign media</T>
                </Button>
              )}
            </CardContent>
          </Card>

        </div>

        {/* Coluna do Mockup/Visualização - Lado Direito (5 Colunas) */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="border-border/40 bg-card/45 backdrop-blur-md shadow-md flex flex-col items-center p-6 h-[660px]">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider self-start mb-4">
              <T>WYSIWYG preview</T>
            </span>

            {/* Mockup do Celular */}
            <div className="relative w-[280px] h-[550px] rounded-[40px] border-[10px] border-zinc-800 dark:border-zinc-900 bg-black shadow-2xl flex flex-col overflow-hidden shrink-0">
              {/* Câmera/Ilha Superior */}
              <div className="absolute top-2 left-1/2 -translate-x-1/2 w-28 h-4 rounded-full bg-zinc-950 z-20 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-800 ml-16" />
              </div>

              <div className="flex-1 flex flex-col relative bg-zinc-900 justify-center overflow-hidden">
                {product ? (
                  <div className="relative w-full h-full flex flex-col justify-between p-4 z-10">
                    {/* Header do Stories */}
                    <div className="flex items-center justify-between w-full text-white/85 text-xs font-bold">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center border border-primary/40 overflow-hidden text-xs">
                          ⚡
                        </div>
                        <span><T>My Stories channel</T></span>
                      </div>
                      <span><T>1h ago</T></span>
                    </div>

                    {/* Imagem do Produto principal e Overlay por cima */}
                    <div className="absolute inset-0 z-0 flex items-center justify-center bg-black/40">
                      {/* Imagem de Fundo (Produto) */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img 
                        src={product.imageUrl} 
                        alt="Preview" 
                        className={`w-full h-full object-cover transition-all ${
                          aspectRatio === "1-1" ? "aspect-square max-h-[260px]" : 
                          aspectRatio === "16-9" ? "aspect-video max-h-[160px]" : "h-full"
                        }`}
                      />

                      {/* Overlay sobreposto */}
                      {selectedOverlay && (
                        <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center">
                          {selectedOverlay.storageKey.match(/\.(mp4|webm|mov|ogg|avi|mkv)$/i) ? (
                            <video 
                              src={`/api/media/serve?file=${selectedOverlay.storageKey}`} 
                              className="w-full h-full object-cover opacity-90"
                              muted
                              loop
                              autoPlay
                              playsInline
                            />
                          ) : (
                            <img 
                              src={`/api/media/serve?file=${selectedOverlay.storageKey}`} 
                              alt="Overlay"
                              className="w-full h-full object-cover opacity-90"
                            />
                          )}
                        </div>
                      )}

                      {/* Simulação de gradiente inferior para leitura de texto */}
                      <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-black/80 to-transparent z-10 pointer-events-none" />
                    </div>

                    {/* Conteúdo do Stories inferior */}
                    <div className="w-full text-white space-y-2 z-10 mt-auto">
                      <div className="p-2 rounded-xl bg-black/40 backdrop-blur-xs border border-white/10 text-xs">
                        <p className="font-extrabold truncate">{product.productName}</p>
                        <p className="text-xs font-black text-amber-400 mt-0.5">
                          Oferta: R$ {product.price.toFixed(2).replace(".", ",")}
                        </p>
                      </div>

                      {/* Link de Link-in-bio simulado */}
                      <div className="w-full py-1.5 px-3 rounded-full bg-primary text-white text-center text-xs font-extrabold shadow-md flex items-center justify-center gap-1.5">
                        <Compass className="w-3 h-3 animate-spin" />
                        <T>CLICK HERE TO BUY</T>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center p-6 space-y-2 text-zinc-500">
                    <ImageIcon className="w-10 h-10 text-zinc-600 mx-auto" />
                    <p className="text-xs font-bold"><T>Get a product to load the visual simulation.</T></p>
                  </div>
                )}

                {/* Ícone de Reprodução de Áudio flutuando */}
                {selectedMusic && isPlaying && (
                  <div className="absolute bottom-20 right-4 z-20 w-8 h-8 rounded-full bg-violet-600 flex items-center justify-center shadow-lg text-white animate-bounce">
                    <Volume2 className="w-4 h-4" />
                  </div>
                )}
              </div>
            </div>

            {/* Ações com a mídia renderizada */}
            {renderedVideoUrl && (
              <div className="w-full grid grid-cols-2 gap-2 mt-4">
                <Button 
                  onClick={handleScheduleRedirect}
                  className="rounded-xl border border-border/40 hover:bg-muted/10 font-bold text-xs"
                  variant="outline"
                >
                  <Calendar className="w-4 h-4 mr-1.5" />
                  Agendar
                </Button>
                <Button 
                  onClick={handlePublishNow}
                  className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 font-bold text-xs shadow-sm flex items-center justify-center"
                >
                  <Send className="w-4 h-4 mr-1.5" />
                  <T>Publish</T>
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
