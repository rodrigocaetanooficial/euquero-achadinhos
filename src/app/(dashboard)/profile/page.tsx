"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import Cropper, { type Area } from "react-easy-crop"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog"
import { Save, Lock, User as UserIcon, Mail, Trash2, KeyRound, Shield, Check, Crop } from "lucide-react"
import { toast } from "sonner"
import { safeLocalStorage } from "@/lib/utils"

import { useConfirmModal } from "@/components/ui/confirm-modal"
import { T, useT } from "@/components/ui/t"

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

export default function ProfilePage() {
  const t = useT()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [avatar, setAvatar] = useState("")
  const [loading, setLoading] = useState(true)

  // Crop state
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedArea, setCroppedArea] = useState<Area | null>(null)

  // Password state
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const [userRole, setUserRole] = useState<string>("user")

  useEffect(() => {
    fetch(`/api/auth/session`)
      .then(r => r.json())
      .then(data => {
        if (data?.user) {
          setName(data.user.name || "")
          setEmail(data.user.email || "")
          if (data.user.role) setUserRole(data.user.role)
          if (data.user.image) setAvatar(data.user.image)
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const { confirm, Modal } = useConfirmModal()

  const initials = name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith("image/")) {
      toast.error(t("Select an image file"))
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t("Image must be at most 5MB"))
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

    // Save avatar to database
    const res = await fetch(`/api/user/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avatar: cropped }),
    })

    if (!res.ok) {
      toast.error(t("Failed to save the photo"))
      return
    }

    // Update NextAuth session cookie
    await fetch(`/api/auth/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trigger: "update",
        session: {
          image: cropped,
        }
      })
    }).catch(() => {})

    setAvatar(cropped)
    safeLocalStorage.setItem("user_avatar", cropped)
    window.dispatchEvent(new Event("storage"))
    setCropSrc(null)
    setCrop({ x: 0, y: 0 })
    setZoom(1)
    setCroppedArea(null)
    toast.success(t("Photo updated!"))
  }

  const handleSaveProfile = async () => {
    if (!name.trim()) {
      toast.error(t("Name is required"))
      return
    }
    if (!email.includes("@")) {
      toast.error(t("Invalid email"))
      return
    }

    const res = await fetch(`/api/user/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email }),
    })

    if (!res.ok) {
      toast.error(t("Failed to save profile"))
      return
    }

    // Update NextAuth session cookie
    await fetch(`/api/auth/session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trigger: "update",
        session: {
          name: name.trim(),
          email: email.trim(),
        }
      })
    }).catch(() => {})

    safeLocalStorage.setItem("user_name", name)
    window.dispatchEvent(new Event("storage"))
    toast.success(t("Profile updated!"))
  }

  const passwordStrength = (pwd: string) => {
    let score = 0
    if (pwd.length >= 8) score++
    if (/[A-Z]/.test(pwd)) score++
    if (/[0-9]/.test(pwd)) score++
    if (/[^A-Za-z0-9]/.test(pwd)) score++
    return score
  }

  const strength = passwordStrength(newPassword)
  const strengthLabel = ["", "Fraca", "Razoável", "Boa", "Forte"][strength]
  const strengthColor = ["", "bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-emerald-500"][strength]

  const handleChangePassword = async () => {
    if (!currentPassword) {
      toast.error(t("Enter the current password"))
      return
    }
    if (newPassword.length < 8) {
      toast.error(t("New password must be at least 8 characters"))
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error(t("Passwords do not match"))
      return
    }
    if (strength < 2) {
      toast.error(t("Password too weak"))
      return
    }

    try {
      const res = await fetch(`/api/user/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      })

      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error || t("Failed to change the password"))
        return
      }

      toast.success(t("Password changed successfully!"))
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    } catch {
      toast.error(t("Connection error while changing the password"))
    }
  }

  const handleDeleteAccount = async () => {
    const ok = await confirm("Tem certeza? Esta ação não pode ser desfeita.", { type: "danger" })
    if (!ok) return
    toast.error(t("Feature disabled in demo mode"))
  }

  return (
    <div className="space-y-6">
      <Modal />
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <UserIcon className="w-6 h-6 text-primary shrink-0" />
            Meu Perfil
          </h1>
        </div>
      </div>

      {/* Avatar + Info */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-bold">Foto de Perfil</CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold">Foto quadrada — clique para trocar e recortar</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative group shrink-0">
            <Avatar className="w-24 h-24 border-4 border-background shadow-md">
              <AvatarImage src={avatar} alt={name} />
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
            <p className="text-xl font-extrabold text-foreground">{name}</p>
            <p className="text-sm text-muted-foreground font-semibold">{email}</p>
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-primary/10 text-primary mt-2">
              <Shield className="w-3.5 h-3.5 mr-1" />
              {userRole === "admin" ? "Administrador" : "Usuário"}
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
            <UserIcon className="w-4.5 h-4.5 text-primary" />
            <T>Personal information</T>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Update your name and contact email</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="text-xs font-semibold"><T>Name</T></Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl"
                />
              </div>
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <Button onClick={handleSaveProfile} className="min-w-[140px] rounded-xl font-bold shadow-sm">
              <Save className="w-4 h-4 mr-2" />
              <T>Save changes</T>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Password */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <KeyRound className="w-4.5 h-4.5 text-primary" />
                <T>Access password</T>
              </CardTitle>
              <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Change your password to keep the account secure</T></CardDescription>
            </div>
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
              <Check className="w-3 h-3 mr-1 animate-pulse" />
              Protegido
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="current-password" className="text-xs font-semibold"><T>Current password</T></Label>
            <Input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={t("Enter your current password")}
              className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl"
            />
          </div>

          <Separator className="my-2 border-border/40" />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-password" className="text-xs font-semibold"><T>New password</T></Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t("Minimum 8 characters")}
                className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl"
              />
              {newPassword && (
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
              <Label htmlFor="confirm-password" className="text-xs font-semibold"><T>Confirm new password</T></Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t("Type again")}
                className="h-10 bg-white/50 dark:bg-zinc-950/50 shadow-xs rounded-xl"
              />
              {confirmPassword && (
                <p className={`text-xs pt-1 flex items-center gap-1 font-bold ${newPassword === confirmPassword ? "text-emerald-600" : "text-red-600"}`}>
                  {newPassword === confirmPassword ? (
                    <><Check className="w-3 h-3" /> <T>Passwords match</T></>
                  ) : (
                    <><Lock className="w-3 h-3" /> <T>Passwords do not match</T></>
                  )}
                </p>
              )}
            </div>
          </div>

          <ul className="text-xs text-muted-foreground space-y-1 bg-muted/30 p-3.5 rounded-xl border border-border/40 font-semibold">
            <li className={newPassword.length >= 8 ? "text-emerald-600 dark:text-emerald-400" : "flex items-center gap-1.5"}>
              <span className="font-mono">{newPassword.length >= 8 ? "✓" : "○"}</span> Pelo menos 8 caracteres
            </li>
            <li className={/[A-Z]/.test(newPassword) ? "text-emerald-600 dark:text-emerald-400" : "flex items-center gap-1.5"}>
              <span className="font-mono">{/[A-Z]/.test(newPassword) ? "✓" : "○"}</span> Uma letra maiúscula
            </li>
            <li className={/[0-9]/.test(newPassword) ? "text-emerald-600 dark:text-emerald-400" : "flex items-center gap-1.5"}>
              <span className="font-mono">{/[0-9]/.test(newPassword) ? "✓" : "○"}</span> Um número
            </li>
            <li className={/[^A-Za-z0-9]/.test(newPassword) ? "text-emerald-600 dark:text-emerald-400" : "flex items-center gap-1.5"}>
              <span className="font-mono">{/[^A-Za-z0-9]/.test(newPassword) ? "✓" : "○"}</span> Um caractere especial
            </li>
          </ul>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => { setCurrentPassword(""); setNewPassword(""); setConfirmPassword("") }} className="rounded-xl font-bold">
              Cancelar
            </Button>
            <Button onClick={handleChangePassword} className="min-w-[160px] rounded-xl font-bold shadow-sm">
              <Lock className="w-4 h-4 mr-2" />
              <T>Change password</T>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone */}
      {userRole !== "admin" && (
        <Card className="shadow-xs border-red-500/30 bg-red-500/5 backdrop-blur-md rounded-2xl overflow-hidden">
          <CardHeader>
            <CardTitle className="text-base text-red-600 font-bold"><T>Danger zone</T></CardTitle>
            <CardDescription className="text-xs text-red-600/80 font-semibold"><T>Irreversible actions for your account</T></CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-red-500/10 rounded-xl border border-red-500/20 text-center sm:text-left">
              <div>
                <p className="text-sm font-bold text-red-700 dark:text-red-400"><T>Delete account</T></p>
                <p className="text-xs text-red-600 dark:text-red-400/80 mt-0.5 font-semibold"><T>All your data will be permanently removed</T></p>
              </div>
              <Button variant="destructive" size="sm" onClick={handleDeleteAccount} className="rounded-xl font-bold shrink-0">
                <Trash2 className="w-4 h-4 mr-2" />
                <T>Delete</T>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
