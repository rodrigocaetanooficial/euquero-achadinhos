"use client"

import { useState, useRef, useEffect } from "react"
import { signIn } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"
import { T, useT } from "@/components/ui/t"

export default function LoginPage() {
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)
  const t = useT()

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    setLoading(true)

    const form = new FormData(e.currentTarget)
    const username = form.get("username") as string
    const password = form.get("password") as string

    // redirect: true uses native form submission (browser sends cookies correctly)
    // This avoids the MissingCSRF error that occurs with fetch()-based signIn
    signIn("credentials", {
      username,
      password,
      redirect: true,
      callbackUrl: window.location.origin + "/publish",
    })
  }

  // Show error from URL query param (set by NextAuth on failed login with redirect:true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search)
    setError(searchParams.get("error"))
  }, [])

  // Load branding from DB via public endpoint — updates automatically when changed in Settings
  const [logoSrc, setLogoSrc] = useState("/logo-100x100.png")
  const [appName, setAppName] = useState("Eu Quero Achadinhos")

  useEffect(() => {
    fetch("/api/brand")
      .then(r => r.json())
      .then(data => {
        if (data?.logoUrl) setLogoSrc(data.logoUrl)
        if (data?.appName) setAppName(data.appName)
      })
      .catch(() => {})
  }, [])

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="flex flex-col items-center gap-3">
          {/* Logo dinâmico — controlado pelas Configurações */}
          <img
            src={logoSrc}
            alt={appName}
            width={100}
            height={100}
            className="w-[100px] h-[100px] object-contain"
          />
          <div className="text-center">
            <h1 className="text-lg font-bold tracking-tight">{appName}</h1>
            <p className="text-xs text-muted-foreground"><T>Publish to multiple platforms</T></p>
          </div>
        </div>

        <form onSubmit={handleSubmit} method="POST" className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs"><T>Username</T></Label>
            <Input
              name="username"
              className="h-10 bg-white border-border shadow-sm"
              placeholder={t("Your username")}
              required
            />
          </div>
          <div className="space-y-2">
            <Label className="text-xs"><T>Password</T></Label>
            <Input
              name="password"
              type="password"
              className="h-10 bg-white border-border shadow-sm"
              placeholder={t("Your password")}
              required
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg p-3">
              {error === "MissingCSRF" ? <T>Session error. Reload the page and try again.</T> :
               error === "CredentialsSignin" ? <T>Invalid username or password</T> :
               `${t("Sign-in error")}: ${error}`}
            </p>
          )}

          <Button type="submit" className="w-full h-10" disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {loading ? <T>Signing in...</T> : <T>Sign in</T>}
          </Button>
        </form>

        <p className="text-xs text-center text-muted-foreground">v3.0</p>
      </div>
    </div>
  )
}
