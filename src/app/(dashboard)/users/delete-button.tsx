"use client"

import { Button } from "@/components/ui/button"
import { Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { api } from "@/lib/api"
import { useConfirmModal } from "@/components/ui/confirm-modal"

export function DeleteUserButton({ userId, username }: { userId: string; username: string }) {
  const router = useRouter()
  const { confirm, Modal } = useConfirmModal()

  const handleDelete = async () => {
    const ok = await confirm(`Excluir usuário ${username}? Esta ação não pode ser desfeita.`, { type: "danger" })
    if (!ok) return
    try {
      const res = await api(`/api/users/${userId}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Erro ao excluir")
      }
      toast.success(`Usuário ${username} removido`)
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir")
    }
  }

  return (
    <>
      <Modal />
      <Button variant="ghost" size="icon" className="w-8 h-8 text-muted-foreground hover:text-destructive" onClick={handleDelete}>
        <Trash2 className="w-4 h-4" />
      </Button>
    </>
  )
}
