"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { T } from "@/components/ui/t"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Upload, Trash2, Loader2, X, ImageIcon, AlertTriangle } from "lucide-react"
import { toast } from "sonner"
import { api, apiJson, apiUrl } from "@/lib/api"
import { useConfirmModal } from "@/components/ui/confirm-modal"
import { MediaUploader } from "@/components/media-uploader"

interface OverlayAsset {
  id: string
  name: string
  size: number
  dimensions: string | null
  storageKey: string
  createdAt: string
  missing?: boolean
}

export default function OverlaysPage() {
  const [overlays, setOverlays] = useState<OverlayAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [isUploaderOpen, setIsUploaderOpen] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [preview, setPreview] = useState<OverlayAsset | null>(null)
  // `missing` vem da API (linha no banco sem arquivo no disco); `broken` é o
  // fallback do onError, para asset antigo em cache que ainda não traz o campo.
  const [broken, setBroken] = useState<Record<string, boolean>>({})
  const isBroken = (a: OverlayAsset) => broken[a.id] === true || a.missing === true
  const markBroken = (id: string) => setBroken(b => (b[id] ? b : { ...b, [id]: true }))
  const { confirm, Modal } = useConfirmModal()

  const fetchOverlays = useCallback(async () => {
    try {
      const data = await apiJson<{ assets: OverlayAsset[] }>("/api/media?type=overlay")
      setOverlays(data.assets || [])
    } catch {
      toast.error("Erro ao carregar overlays")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchOverlays() }, [fetchOverlays])

  const handleUploadComplete = () => {
    fetchOverlays()
  }

  const handleDelete = async (id: string, name: string) => {
    const ok = await confirm(`Tem certeza que deseja deletar "${name}"? Esta ação não pode ser desfeita.`, { type: "danger" })
    if (!ok) return
    setDeleting(id)
    try {
      const res = await api(`/api/media?id=${id}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Erro ao deletar")
      }
      toast.success("Overlay deletado")
      if (preview?.id === id) setPreview(null)
      fetchOverlays()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao deletar")
    } finally {
      setDeleting(null)
    }
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / 1048576).toFixed(1)} MB`
  }

  const imageUrl = (storageKey: string) => apiUrl(`/api/media/serve?file=${encodeURIComponent(storageKey)}`)

  return (
    <div className="space-y-6">
      <Modal />

      {/* Preview modal */}
      <Dialog open={!!preview} onOpenChange={(open) => { if (!open) setPreview(null) }}>
        <DialogContent className="sm:max-w-3xl p-0 bg-black border-0 overflow-hidden rounded-2xl shadow-xl">
          <div className="relative">
            <button
              onClick={() => setPreview(null)}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            {preview && (
              isBroken(preview) ? (
                <div className="flex flex-col items-center justify-center gap-2 py-24 text-amber-500">
                  <AlertTriangle className="w-6 h-6" />
                  <p className="text-sm font-bold">Arquivo ausente no servidor</p>
                  <p className="text-xs text-neutral-400">Envie o arquivo novamente para usar este overlay.</p>
                </div>
              ) : preview.storageKey.match(/\.(mp4|webm|mov|ogg|avi|mkv)$/i) ? (
                <video
                  src={imageUrl(preview.storageKey)}
                  className="w-full h-auto max-h-[80vh] object-contain"
                  controls
                  autoPlay
                  loop
                  playsInline
                  preload="metadata"
                />
              ) : (
                <img
                  src={imageUrl(preview.storageKey)}
                  alt={preview.name}
                  className="w-full h-auto max-h-[80vh] object-contain"
                />
              )
            )}
          </div>
          {preview && (
            <div className="px-5 py-4 bg-zinc-950 text-white">
              <p className="text-sm font-bold truncate">{preview.name}</p>
              <p className="text-xs text-neutral-400 mt-0.5 font-semibold">
                {preview.dimensions || "Dimensões desconhecidas"} · {formatSize(preview.size)}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <ImageIcon className="w-6 h-6 text-primary shrink-0" />
            Banners & Overlays
          </h1>
        </div>
        
        <Button onClick={() => setIsUploaderOpen(!isUploaderOpen)} className="rounded-xl shrink-0">
          <Upload className="w-4 h-4 mr-2" />
          {isUploaderOpen ? "Fechar Painel" : "Enviar Overlays"}
        </Button>
      </div>

      {isUploaderOpen && (
        <MediaUploader 
          endpoint="/api/media?type=overlay" 
          accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm,video/quicktime,video/x-matroska,video/x-msvideo" 
          onUploadComplete={handleUploadComplete} 
          onClose={() => setIsUploaderOpen(false)} 
        />
      )}

      {loading ? (
        <div className="p-24 flex flex-col items-center justify-center space-y-3 border border-border/40 bg-card/45 backdrop-blur-md rounded-2xl shadow-xs">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider"><T>Loading overlays...</T></div>
        </div>
      ) : overlays.length === 0 ? (
        <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
          <CardContent className="p-16 text-center text-sm font-semibold text-muted-foreground">
            <T>No overlay uploaded. Upload PNG images (preferably with a transparent background) to apply to your posts.</T>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {overlays.map((img) => (
            <Card key={img.id} className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md overflow-hidden group hover:shadow-md transition-all duration-300 rounded-2xl">
              <div
                className="aspect-[9/16] bg-zinc-950 flex items-center justify-center relative cursor-pointer overflow-hidden border-b border-border/40"
                onClick={() => setPreview(img)}
              >
                {isBroken(img) ? (
                  <div className="flex flex-col items-center gap-1.5 text-center px-3">
                    <AlertTriangle className="w-5 h-5 text-amber-500" />
                    <span className="text-xs font-bold text-amber-500 leading-tight">
                      Arquivo ausente no servidor
                    </span>
                  </div>
                ) : img.storageKey.match(/\.(mp4|webm|mov|ogg|avi|mkv)$/i) ? (
                  <video
                    src={`${imageUrl(img.storageKey)}#t=0.1`}
                    className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-102"
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    onError={() => markBroken(img.id)}
                    onMouseOver={(e) => { (e.currentTarget as HTMLVideoElement).play().catch(() => {}) }}
                    onMouseOut={(e) => (e.currentTarget as HTMLVideoElement).pause()}
                  />
                ) : (
                  <img
                    src={imageUrl(img.storageKey)}
                    alt={img.name}
                    className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-102"
                    loading="lazy"
                    onError={() => markBroken(img.id)}
                  />
                )}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                  <Button
                    variant="destructive"
                    size="icon"
                    className="z-10 rounded-xl"
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDelete(img.id, img.name)
                    }}
                    disabled={deleting === img.id}
                  >
                    {deleting === img.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
              <CardContent className="p-3">
                <p className="text-xs font-bold truncate text-foreground" title={img.name}>{img.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5 font-semibold">
                  {img.dimensions || "—"} · {formatSize(img.size)}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
