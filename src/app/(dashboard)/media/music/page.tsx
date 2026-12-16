"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { T } from "@/components/ui/t"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Music, Upload, Play, Pause, Trash2, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { api, apiJson, apiUrl } from "@/lib/api"
import { useConfirmModal } from "@/components/ui/confirm-modal"
import { MediaUploader } from "@/components/media-uploader"

interface MusicAsset {
  id: string
  name: string
  size: number
  duration: string | null
  storageKey: string
  createdAt: string
}

export default function MusicPage() {
  const [songs, setSongs] = useState<MusicAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [isUploaderOpen, setIsUploaderOpen] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const { confirm, Modal } = useConfirmModal()

  const fetchSongs = useCallback(async () => {
    try {
      const data = await apiJson<{ assets: MusicAsset[] }>("/api/media?type=music")
      setSongs(data.assets || [])
    } catch {
      toast.error("Erro ao carregar músicas")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchSongs() }, [fetchSongs])

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
  }, [])

  const stopCurrent = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      audioRef.current = null
    }
    setPlayingId(null)
  }, [])

  const togglePlay = useCallback((id: string, storageKey: string) => {
    if (playingId === id) {
      if (audioRef.current) {
        audioRef.current.pause()
        setPlayingId(null)
      }
      return
    }

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }

    const audio = new Audio(apiUrl(`/api/media/serve?file=${encodeURIComponent(storageKey)}`))
    audio.onended = () => setPlayingId(null)
    audio.onerror = () => {
      toast.error("Erro ao tocar música")
      setPlayingId(null)
    }
    audio.play().catch(() => setPlayingId(null))
    audioRef.current = audio
    setPlayingId(id)
  }, [playingId])

  const handleUploadComplete = () => {
    fetchSongs()
  }

  const handleDelete = async (id: string) => {
    const ok = await confirm("Tem certeza que deseja deletar esta música? Esta ação não pode ser desfeita.", { type: "danger" })
    if (!ok) return
    setDeleting(id)
    try {
      const res = await api(`/api/media?id=${id}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Erro ao deletar")
      }
      toast.success("Música deletada")
      if (playingId === id) stopCurrent()
      fetchSongs()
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

  return (
    <div className="space-y-6">
      <Modal />
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Music className="w-6 h-6 text-primary shrink-0" />
            <T>Background music</T>
          </h1>
        </div>
        
        <Button onClick={() => setIsUploaderOpen(!isUploaderOpen)} className="rounded-xl shrink-0">
          <Upload className="w-4 h-4 mr-2" />
          {isUploaderOpen ? "Fechar Painel" : "Enviar Músicas"}
        </Button>
      </div>

      {isUploaderOpen && (
        <MediaUploader 
          endpoint="/api/media?type=music" 
          accept="audio/*" 
          onUploadComplete={handleUploadComplete} 
          onClose={() => setIsUploaderOpen(false)} 
        />
      )}

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="p-16 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <div className="text-xs font-bold text-muted-foreground uppercase tracking-wider"><T>Loading tracks...</T></div>
            </div>
          ) : songs.length === 0 ? (
            <div className="p-16 text-center text-sm font-semibold text-muted-foreground">
              <T>No music uploaded. Add new audio files to use in your videos.</T>
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {songs.map((s) => (
                <div key={s.id} className="flex items-center gap-4 p-4 hover:bg-muted/30 transition-colors duration-200">
                  <button
                    onClick={() => togglePlay(s.id, s.storageKey)}
                    className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/95 shrink-0 shadow-sm transition-transform active:scale-95"
                  >
                    {playingId === s.id ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">{s.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 font-semibold">
                      {s.duration || "0:00"} · {formatSize(s.size)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(s.id)}
                    disabled={deleting === s.id}
                    className="w-8 h-8 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                  >
                    {deleting === s.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
