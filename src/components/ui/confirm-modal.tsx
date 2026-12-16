"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import {
  AlertTriangle,
  Info,
  XCircle,
  Trash2,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react"

type ModalType = "alert" | "confirm" | "error" | "warning" | "danger" | "success"

interface ConfirmModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  message: string
  type?: ModalType
  confirmLabel?: string
  cancelLabel?: string
  onConfirm?: () => void
  onCancel?: () => void
}

const iconMap: Record<ModalType, { icon: React.ReactNode; color: string; bg: string; ring: string }> = {
  alert: {
    icon: <AlertTriangle className="w-6 h-6" />,
    color: "text-amber-600",
    bg: "bg-amber-50",
    ring: "ring-amber-200",
  },
  warning: {
    icon: <ShieldAlert className="w-6 h-6" />,
    color: "text-orange-600",
    bg: "bg-orange-50",
    ring: "ring-orange-200",
  },
  confirm: {
    icon: <Info className="w-6 h-6" />,
    color: "text-blue-600",
    bg: "bg-blue-50",
    ring: "ring-blue-200",
  },
  error: {
    icon: <XCircle className="w-6 h-6" />,
    color: "text-red-600",
    bg: "bg-red-50",
    ring: "ring-red-200",
  },
  danger: {
    icon: <Trash2 className="w-6 h-6" />,
    color: "text-red-600",
    bg: "bg-red-50",
    ring: "ring-red-200",
  },
  success: {
    icon: <CheckCircle2 className="w-6 h-6" />,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    ring: "ring-emerald-200",
  },
}

const defaultTitles: Record<ModalType, string> = {
  alert: "Atenção",
  warning: "Aviso",
  confirm: "Confirmação",
  error: "Erro",
  danger: "Ação irreversível",
  success: "Sucesso",
}

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  message,
  type = "confirm",
  confirmLabel = "OK",
  cancelLabel = "Cancelar",
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const style = iconMap[type]

  const handleConfirm = useCallback(() => {
    onConfirm?.()
    onOpenChange(false)
  }, [onOpenChange, onConfirm])

  const handleCancel = useCallback(() => {
    onCancel?.()
    onOpenChange(false)
  }, [onOpenChange, onCancel])

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault()
        handleConfirm()
      } else if (e.key === "Escape") {
        e.preventDefault()
        handleCancel()
      }
    },
    [handleConfirm, handleCancel]
  )

  useEffect(() => {
    if (open) {
      document.addEventListener("keydown", handleKeyDown)
      return () => document.removeEventListener("keydown", handleKeyDown)
    }
  }, [open, handleKeyDown])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-md p-0 gap-0 overflow-hidden rounded-2xl shadow-2xl border border-border/50"
        showCloseButton={false}
      >
        {/* Header with icon */}
        <div className="flex items-start gap-4 px-6 pt-6 pb-4">
          <div
            className={`shrink-0 flex items-center justify-center w-12 h-12 rounded-xl ${style.bg} ${style.color} ring-1 ${style.ring}`}
          >
            {style.icon}
          </div>
          <div className="flex-1 min-w-0 pt-0.5">
            <DialogTitle className="text-base font-semibold text-foreground leading-snug">
              {title || defaultTitles[type]}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
              {message}
            </DialogDescription>
          </div>
        </div>

        {/* Divider */}
        <div className="h-px bg-border/60 mx-6" />

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4">
          {type === "confirm" || type === "danger" || type === "warning" ? (
            <Button variant="outline" size="sm" onClick={handleCancel} className="rounded-lg">
              {cancelLabel}
            </Button>
          ) : null}
          <Button
            size="sm"
            onClick={handleConfirm}
            className={`rounded-lg font-medium ${
              type === "danger" || type === "error"
                ? "bg-red-600 text-white hover:bg-red-700 shadow-sm"
                : ""
            }`}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Hook-style helper for simpler usage
export function useConfirmModal() {
  const resolveRef = useRef<((value: boolean) => void) | null>(null)

  const [state, setState] = useState<{
    open: boolean
    type: ModalType
    title?: string
    message: string
    confirmLabel?: string
  }>({ open: false, type: "confirm", message: "" })

  const stateRef = useRef(state)
  stateRef.current = state

  const confirm = useCallback(
    (
      message: string,
      options?: { title?: string; type?: ModalType; confirmLabel?: string }
    ): Promise<boolean> => {
      return new Promise((resolve) => {
        resolveRef.current = resolve
        setState({
          open: true,
          type: options?.type || "confirm",
          title: options?.title,
          message,
          confirmLabel: options?.confirmLabel,
        })
      })
    },
    []
  )

  const handleConfirm = useCallback(() => {
    resolveRef.current?.(true)
    resolveRef.current = null
    setState((s) => ({ ...s, open: false }))
  }, [])

  const handleCancel = useCallback(() => {
    resolveRef.current?.(false)
    resolveRef.current = null
    setState((s) => ({ ...s, open: false }))
  }, [])

  const handleConfirmRef = useRef(handleConfirm)
  handleConfirmRef.current = handleConfirm

  const handleCancelRef = useRef(handleCancel)
  handleCancelRef.current = handleCancel

  const Modal = useCallback(
    () => (
      <ConfirmModal
        open={stateRef.current.open}
        onOpenChange={(open) => {
          if (!open) handleCancelRef.current()
        }}
        title={stateRef.current.title}
        message={stateRef.current.message}
        type={stateRef.current.type}
        confirmLabel={stateRef.current.confirmLabel}
        onConfirm={handleConfirmRef.current}
        onCancel={handleCancelRef.current}
      />
    ),
    []
  )

  return { confirm, Modal }
}
