"use client"

import { T, useT } from "@/components/ui/t"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Plus, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"

export function CreateUserDialog() {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [role, setRole] = useState("user")
  const router = useRouter()

  const handleCreate = async () => {
    if (!username || !password) {
      toast.error("Usuário e senha são obrigatórios")
      return
    }
    setLoading(true)
    try {
      const res = await api("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, name, role }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Erro ao criar usuário")
      }
      toast.success(`Usuário ${username} criado`)
      setOpen(false)
      setUsername("")
      setPassword("")
      setName("")
      setRole("user")
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button>
          <Plus className="w-4 h-4 mr-2" />
          <T>New user</T>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle><T>Create user</T></DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label htmlFor="username"><T>Username</T></Label>
            <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder={t("user.name")} className="h-10 bg-white shadow-sm" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="name"><T>Name</T></Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Full name")} className="h-10 bg-white shadow-sm" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password"><T>Password</T></Label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("Minimum 8 characters")} className="h-10 bg-white shadow-sm" />
          </div>
          <div className="space-y-2">
            <Label>Tipo</Label>
            <Select value={role} onValueChange={(v) => setRole(v || "user")}>
              <SelectTrigger className="h-10 bg-white shadow-sm">
                <SelectValue>
                  {role === "admin" ? "Administrador" : "Usuário"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="user"><T>Username</T></SelectItem>
                <SelectItem value="admin">Administrador</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={handleCreate} disabled={loading} className="w-full">
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {loading ? "Criando..." : "Criar Usuário"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
