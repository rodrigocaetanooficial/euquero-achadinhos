"use client"

import { useState, useCallback } from "react"
import { T, useT } from "@/components/ui/t"
import { useRouter } from "next/navigation"
import Cropper, { type Area } from "react-easy-crop"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { ArrowLeft, UserPlus, Loader2, Mail, KeyRound, Check, Lock, Crop, Shield } from "lucide-react"
import { toast } from "sonner"
import Link from "next/link"
import { api } from "@/lib/api"

function getCroppedImg(imageSrc: string, pixelCrop: Area): Promise<string> {
  const image = new Image()
  image.src = imageSrc
  return new Promise((resolve) => {
    image.onload = () => {
      const canvas = document.createElement("canvas")
      canvas.width = 300
      canvas.height = 300
      const ctx = canvas.getContext("2d")!
      ctx.drawImage(
        image,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        300,
        300,
      )
      resolve(canvas.toDataURL("image/jpeg", 0.95))
    }
  })
}

export default function NewUserPage() {
  const t = useT()
  const router = useRouter()
  const [username, setUsername] = useState("")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [role, setRole] = useState("user")
  const [avatar, setAvatar] = useState("")
  const [loading, setLoading] = useState(false)

  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedArea, setCroppedArea] = useState<Area | null>(null)

  const initials = (name || username || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  const passwordStrength = (pwd: string) => {
    let score = 0
    if (pwd.length >= 8) score++
    if (/[A-Z]/.test(pwd)) score++
    if (/[0-9]/.test(pwd)) score++
    if (/[^A-Za-z0-9]/.test(pwd)) score++
    return score
  }

  const strength = passwordStrength(password)
  const strengthLabel = ["", "Fraca", "Razoável", "Boa", "Forte"][strength]
  const strengthColor = ["", "bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-emerald-500"][strength]

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(t("Select an image file"))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Imagem deve ter no máximo 5MB")
      return
    }
    const reader = new FileReader()
    reader.onload = () => setCropSrc(reader.result as string)
    reader.readAsDataURL(file)
  }

  const handleCropComplete = useCallback((_: Area, croppedAreaPixels: Area) => {
    setCroppedArea(croppedAreaPixels)
  }, [])

  const handleCropConfirm = async () => {
    if (!cropSrc || !croppedArea) return
    const cropped = await getCroppedImg(cropSrc, croppedArea)
    setAvatar(cropped)
    setCropSrc(null)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedArea(null)
    toast.success("Foto definida!")
  }

  const handleCreate = async () => {
    if (!username.trim()) {
      toast.error("Usuário é obrigatório")
      return
    }
    if (password.length < 8) {
      toast.error("Senha deve ter pelo menos 8 caracteres")
      return
    }
    if (strength < 2) {
      toast.error("Senha muito fraca")
      return
    }
    if (password !== confirmPassword) {
      toast.error("As senhas não coincidem")
      return
    }
    setLoading(true)
    try {
      const res = await api("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, name: name || undefined, avatar: avatar || undefined, role }),
      })
      if (!res.ok) throw new Error((await res.json()).error || "Erro ao criar usuário")
      toast.success("Usuário criado com sucesso!")
      router.push("/users")
      router.refresh()
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Erro")
    }
    setLoading(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/users">
          <Button variant="ghost" size="icon" className="rounded-xl border border-border/20">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <UserPlus className="w-6 h-6 text-primary shrink-0" />
            <T>New user</T>
          </h1>
        </div>
      </div>

      {/* Avatar + Info */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-bold">Foto de Perfil</CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold">Foto quadrada — clique para selecionar e recortar</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative group shrink-0">
            <Avatar className="w-24 h-24 border-4 border-background shadow-md">
              <AvatarImage src={avatar} alt={name || username} />
              <AvatarFallback className="text-xl font-bold bg-primary text-primary-foreground">{initials}</AvatarFallback>
            </Avatar>
            <label
              htmlFor="avatar-upload"
              className="absolute inset-0 rounded-full bg-black/60 flex flex-col items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer duration-300"
            >
              <Crop className="w-5 h-5 text-white" />
              <span className="text-xs text-white font-black">Recortar</span>
            </label>
            <input
              id="avatar-upload"
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>
          <div className="flex-1 space-y-1.5 text-center sm:text-left">
            <p className="text-xl font-extrabold text-foreground">{name || "Novo Usuário"}</p>
            <p className="text-sm text-muted-foreground font-semibold">@{username || "username"}</p>
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-primary/10 text-primary mt-2">
              <Shield className="w-3.5 h-3.5 mr-1" />
              {role === "admin" ? "Administrador" : "Usuário"}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Crop Dialog */}
      <Dialog open={!!cropSrc} onOpenChange={() => setCropSrc(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl border-border/40">
          <DialogHeader>
            <DialogTitle className="font-bold">Recortar Foto</DialogTitle>
            <DialogDescription className="text-xs font-semibold text-muted-foreground"><T>Drag to adjust. The crop will be square.</T></DialogDescription>
          </DialogHeader>
          <div className="relative w-full aspect-square bg-zinc-900 rounded-xl overflow-hidden my-2 border border-border/40">
            {cropSrc && (
              <Cropper
                image={cropSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={handleCropComplete}
              />
            )}
          </div>
          <div className="flex items-center gap-3 py-2">
            <span className="text-xs text-muted-foreground font-bold shrink-0">Zoom</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="flex-1 h-1.5 accent-primary bg-muted rounded-lg appearance-none cursor-pointer"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCropSrc(null)} className="rounded-xl">Cancelar</Button>
            <Button onClick={handleCropConfirm} className="rounded-xl">
              <Check className="w-4 h-4 mr-2" />
              Confirmar Recorte
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Personal Info */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader>
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Shield className="w-4.5 h-4.5 text-primary" />
            <T>Account information</T>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Fill in the basic data for the new user</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="username" className="text-xs font-semibold"><T>Username</T></Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={t("user.name")}
                className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl font-medium"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-semibold"><T>Full name</T></Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("Full name")}
                className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl font-medium"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@exemplo.com"
                  className="pl-10 h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl font-medium"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role" className="text-xs font-semibold"><T>Account type</T></Label>
              <Select value={role} onValueChange={(v) => setRole(v || "user")}>
                <SelectTrigger className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl font-semibold">
                  <SelectValue>
                    {role === "admin" ? "Administrador" : "Usuário"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border/40 font-medium">
                  <SelectItem value="user" className="text-xs font-semibold">Usuário</SelectItem>
                  <SelectItem value="admin" className="text-xs font-semibold">Administrador</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Password */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader>
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <KeyRound className="w-4.5 h-4.5 text-primary" />
            <T>Access password</T>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Set a strong first-access password for the user</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-semibold">Senha</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("Minimum 8 characters")}
                className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl"
              />
              {password && (
                <div className="flex items-center gap-2 pt-1">
                  <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden flex gap-0.5">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className={`flex-1 h-full transition-colors ${i <= strength ? strengthColor : "bg-muted"}`}
                      />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground font-black min-w-[60px] text-right">
                    {strengthLabel}
                  </span>
                </div>
              )}
            </div>
            
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password" className="text-xs font-semibold"><T>Confirm password</T></Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Digite novamente"
                className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl"
              />
              {confirmPassword && (
                <p className={`text-xs pt-1 flex items-center gap-1 font-bold ${password === confirmPassword ? "text-emerald-600" : "text-red-600"}`}>
                  {password === confirmPassword ? (
                    <><Check className="w-3 h-3" /> Senhas coincidem</>
                  ) : (
                    <><Lock className="w-3 h-3" /> <T>Passwords do not match</T></>
                  )}
                </p>
              )}
            </div>
          </div>

          <ul className="text-xs text-muted-foreground space-y-1 bg-muted/30 p-3.5 rounded-xl border border-border/40 font-semibold">
            <li className={password.length >= 8 ? "text-emerald-600 dark:text-emerald-400" : "flex items-center gap-1.5"}>
              <span className="font-mono">{password.length >= 8 ? "✓" : "○"}</span> Pelo menos 8 caracteres
            </li>
            <li className={/[A-Z]/.test(password) ? "text-emerald-600 dark:text-emerald-400" : "flex items-center gap-1.5"}>
              <span className="font-mono">{/[A-Z]/.test(password) ? "✓" : "○"}</span> Uma letra maiúscula
            </li>
            <li className={/[0-9]/.test(password) ? "text-emerald-600 dark:text-emerald-400" : "flex items-center gap-1.5"}>
              <span className="font-mono">{/[0-9]/.test(password) ? "✓" : "○"}</span> Um número
            </li>
            <li className={/[^A-Za-z0-9]/.test(password) ? "text-emerald-600 dark:text-emerald-400" : "flex items-center gap-1.5"}>
              <span className="font-mono">{/[^A-Za-z0-9]/.test(password) ? "✓" : "○"}</span> Um caractere especial
            </li>
          </ul>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-2 justify-end pt-2">
        <Link href="/users">
          <Button variant="outline" className="rounded-xl font-bold">Cancelar</Button>
        </Link>
        <Button onClick={handleCreate} disabled={loading} className="min-w-[160px] rounded-xl font-bold shadow-sm">
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Criando...</>
          ) : (
            <><UserPlus className="w-4 h-4 mr-2" /> <T>Create user</T></>
          )}
        </Button>
      </div>
    </div>
  )
}
