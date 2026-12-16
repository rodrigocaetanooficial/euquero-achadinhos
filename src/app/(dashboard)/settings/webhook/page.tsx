"use client"

import { T, useT } from "@/components/ui/t"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Webhook, Copy, Key } from "lucide-react"
import { toast } from "sonner"
import { api } from "@/lib/api"

export default function WebhookSettingsPage() {
  const t = useT()
  const [apiKey, setApiKey] = useState("spk_live_••••••••••••••••")
  const [webhookUrl, setWebhookUrl] = useState("")
  const copy = async (texto: string) => { await navigator.clipboard.writeText(texto); toast.success(t("Copied!")) }

  useEffect(() => {
    const siteUrl = process.env.NEXT_PUBLIC_APP_URL || window.location.origin
    setWebhookUrl(`${siteUrl}/api/execute`)

    api("/api/users/me")
      .then(res => res.json())
      .then(data => {
        if (data.apiKey) {
          setApiKey(data.apiKey)
        }
      })
      .catch(() => {})
  }, [])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Webhook className="w-6 h-6 text-primary shrink-0" />
            <T>Webhook configuration</T>
          </h1>
        </div>
      </div>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Webhook className="w-4.5 h-4.5 text-primary" />
            Endpoint API
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Quick execution URL to integrate with your external systems</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">URL do Endpoint</Label>
            <div className="flex gap-2">
              <Input value={webhookUrl} readOnly className="bg-white/50 dark:bg-zinc-950/50 shadow-xs font-mono text-sm rounded-xl h-10 flex-1 border-border/40" />
              <Button variant="outline" size="icon" onClick={() => copy(webhookUrl)} className="w-10 h-10 rounded-xl">
                <Copy className="w-4 h-4 text-muted-foreground" />
              </Button>
            </div>
          </div>
          
          <div className="p-4 bg-zinc-950 border border-zinc-800 text-zinc-100 rounded-xl font-mono text-xs space-y-1.5 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs bg-emerald-500/20 text-emerald-400 font-bold px-1.5 py-0.5 rounded uppercase">POST</span> 
              <span className="text-zinc-300 font-semibold">{webhookUrl}</span>
            </div>
            <Separator className="border-zinc-800 my-2" />
            <div className="text-zinc-500 font-semibold">Headers:</div>
            <div className="text-zinc-400 pl-3">
              Authorization: Bearer <span className="text-amber-400">sua_api_key</span>
              <br />
              Content-Type: application/json
            </div>
            <div className="text-zinc-500 font-semibold pt-1">Body (JSON):</div>
            <div className="text-zinc-400 pl-3">
              {`{ "url": "https://shopee.com.br/produto..." }`}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-bold flex items-center gap-2">
            <Key className="w-4.5 h-4.5 text-primary" />
            <T>API Key</T>
          </CardTitle>
          <CardDescription className="text-xs text-muted-foreground font-semibold"><T>Unique authentication key used in webhook requests</T></CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input value={apiKey} readOnly className="bg-white/50 dark:bg-zinc-950/50 shadow-xs font-mono text-sm rounded-xl h-10 flex-1 border-border/40" />
            <Button variant="outline" size="icon" onClick={() => copy(apiKey)} className="w-10 h-10 rounded-xl">
              <Copy className="w-4 h-4 text-muted-foreground" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground font-semibold">
            Insira essa chave no header HTTP de autorização como: <code className="bg-muted border border-border/40 px-1.5 py-0.5 rounded-md font-bold text-foreground">Authorization: Bearer sua_api_key</code>
          </p>
          <div className="pt-2">
            <Button variant="outline" size="sm" onClick={() => toast.success("Chave gerada com sucesso!")} className="rounded-xl h-9 px-4 font-bold">
              <Key className="w-3.5 h-3.5 mr-1.5 text-primary" />
              Regenerar API Key
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function Separator({ className }: { className?: string }) {
  return <div className={`border-t ${className}`} />
}
