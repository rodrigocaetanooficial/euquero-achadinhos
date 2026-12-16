"use client"

import { useState, useRef, useCallback } from "react"
import { T } from "@/components/ui/t"
import { UploadCloud, File as FileIcon, X, Loader2, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"

interface MediaUploaderProps {
  endpoint: string
  accept: string
  onUploadComplete: () => void
  onClose: () => void
}

interface FileStatus {
  file: File
  status: "pending" | "uploading" | "success" | "error"
}

export function MediaUploader({ endpoint, accept, onUploadComplete, onClose }: MediaUploaderProps) {
  const [files, setFiles] = useState<FileStatus[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files)
      addFiles(droppedFiles)
    }
  }, [])

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(Array.from(e.target.files))
    }
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const uploadQueue = useRef<File[]>([])
  const isProcessing = useRef(false)

  const processQueue = async () => {
    if (isProcessing.current) return
    isProcessing.current = true
    setIsUploading(true)

    let uploadedCount = 0
    let hasError = false

    while (uploadQueue.current.length > 0) {
      const file = uploadQueue.current.shift()
      if (!file) continue

      setFiles((prev) => {
        const copy = [...prev]
        const idx = copy.findIndex(f => f.file === file)
        if (idx !== -1) copy[idx].status = "uploading"
        return copy
      })

      try {
        const formData = new FormData()
        formData.append("file", file)

        const res = await api(endpoint, {
          method: "POST",
          body: formData,
        })

        if (!res.ok) throw new Error("Upload failed")

        setFiles((prev) => {
          const copy = [...prev]
          const idx = copy.findIndex(f => f.file === file)
          if (idx !== -1) copy[idx].status = "success"
          return copy
        })
        uploadedCount++
      } catch (err) {
        setFiles((prev) => {
          const copy = [...prev]
          const idx = copy.findIndex(f => f.file === file)
          if (idx !== -1) copy[idx].status = "error"
          return copy
        })
        hasError = true
      }
    }

    setIsUploading(false)
    isProcessing.current = false

    if (uploadedCount > 0) {
      toast.success(`${uploadedCount} arquivo(s) enviado(s) com sucesso!`)
      onUploadComplete()
    }
    if (hasError) {
      toast.error("Alguns arquivos falharam ao enviar.")
    } else {
      setTimeout(() => {
        setFiles([])
        onClose()
      }, 1000)
    }
  }

  const addFiles = (newFiles: File[]) => {
    setFiles((prev) => [
      ...prev,
      ...newFiles.map((file) => ({ file, status: "pending" as const })),
    ])
    uploadQueue.current.push(...newFiles)
    processQueue()
  }

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  return (
    <Card className="shadow-sm border-border/60 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-300 mb-6">
      <CardContent className="p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold"><T>Upload files</T></h3>
          <Button variant="ghost" size="icon" onClick={onClose} disabled={isUploading}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        <div
          className={`border-2 border-dashed rounded-lg p-10 flex flex-col items-center justify-center transition-colors cursor-pointer ${
            isDragging ? "border-primary bg-primary/5" : "border-border/60 hover:bg-muted/30"
          }`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <UploadCloud className="w-10 h-10 text-muted-foreground mb-4" />
          <p className="text-sm font-medium mb-1">
            <T>Drag and drop files here, or</T>
          </p>
          <p className="text-xs text-muted-foreground mb-4">
            Suporta múltiplos arquivos ({accept})
          </p>
          
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            accept={accept}
            multiple
          />
          <Button 
            variant="secondary" 
            disabled={isUploading}
            onClick={(e) => {
              e.stopPropagation()
              fileInputRef.current?.click()
            }}
          >
            Selecionar Arquivos
          </Button>
        </div>

        {files.length > 0 && (
          <div className="mt-6 space-y-3">
            <h4 className="text-sm font-medium">Progresso ({files.length})</h4>
            <div className="max-h-60 overflow-y-auto space-y-2 pr-2">
              {files.map((fileStatus, index) => (
                <div key={`${fileStatus.file.name}-${index}`} className="flex items-center justify-between bg-muted/30 p-2 rounded border border-border/50 text-sm">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <FileIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                    <span className="truncate">{fileStatus.file.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-muted-foreground">
                      {(fileStatus.file.size / 1024 / 1024).toFixed(2)} MB
                    </span>
                    {fileStatus.status === "pending" && (
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeFile(index)} disabled={isUploading}>
                        <X className="w-3 h-3" />
                      </Button>
                    )}
                    {fileStatus.status === "uploading" && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
                    {fileStatus.status === "success" && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                    {fileStatus.status === "error" && <span className="text-xs text-red-500">Erro</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
