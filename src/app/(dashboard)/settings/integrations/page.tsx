"use client"

import { T, useT } from "@/components/ui/t"
import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Copy, Link2, ShieldCheck, Check } from "lucide-react"
import { toast } from "sonner"
import { api, apiUrl } from "@/lib/api"

export default function IntegrationsPage() {
  const t = useT()
  const [origin, setOrigin] = useState("")
  const [copiedField, setCopiedField] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin)
    }

    api("/api/users/me")
      .then(res => res.json())
      .then(() => {})
      .catch(() => {})
  }, [])

  const copyToClipboard = async (text: string, fieldId: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(fieldId)
      toast.success(t("Copied to clipboard!"))
      setTimeout(() => setCopiedField(null), 2000)
    } catch {
      toast.error("Erro ao copiar texto")
    }
  }

  const tiktokCallbackUrl = `${origin}${apiUrl("/api/auth/tiktok/callback")}`
  const instagramWebhookUrl = `${origin}${apiUrl("/api/instagram/webhook")}`

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
          <Link2 className="w-7 h-7 text-primary shrink-0" />
          <T>Integrations and webhooks</T>
        </h1>
      </div>

      {/* Developer URLs Card */}
      <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl overflow-hidden">
        <CardHeader className="pb-4 border-b border-border/10 bg-muted/5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 flex items-center justify-center text-amber-500">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-base font-bold">Callbacks Oficiais de Desenvolvedor</CardTitle>
              <CardDescription className="text-xs text-muted-foreground font-semibold mt-0.5">
                <T>URLs used to configure official permissions in the Meta and TikTok developer portals.</T>
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          {/* TikTok Callback */}
          <div className="space-y-2">
            <Label className="text-xs font-bold flex items-center gap-1.5 text-foreground">
              TikTok OAuth - Redirect URI (Sandbox &amp; Production)
            </Label>
            <div className="flex gap-2">
              <Input value={tiktokCallbackUrl} readOnly className="bg-white/50 dark:bg-zinc-950/50 shadow-xs font-mono text-xs rounded-xl h-10 flex-1 border-border/40" />
              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => copyToClipboard(tiktokCallbackUrl, "tiktok")} 
                className="w-10 h-10 rounded-xl shrink-0"
              >
                {copiedField === "tiktok" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground font-semibold">
              <T>Add this exact URL in the **Redirect URI** section of the **Login Kit** product in the TikTok Developer console.</T>
            </p>
          </div>

          <Separator className="border-border/10" />

          {/* Instagram Webhook */}
          <div className="space-y-2">
            <Label className="text-xs font-bold flex items-center gap-1.5 text-foreground">
              <T>Instagram webhook URL (real-time comment capture)</T>
            </Label>
            <div className="flex gap-2">
              <Input value={instagramWebhookUrl} readOnly className="bg-white/50 dark:bg-zinc-950/50 shadow-xs font-mono text-xs rounded-xl h-10 flex-1 border-border/40" />
              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => copyToClipboard(instagramWebhookUrl, "instagram")} 
                className="w-10 h-10 rounded-xl shrink-0"
              >
                {copiedField === "instagram" ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
              </Button>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-zinc-50 dark:bg-zinc-950/20 p-3.5 border border-border/30 rounded-xl">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-muted-foreground uppercase tracking-wide"><T>Verify Token</T></div>
                <div className="text-xs font-mono font-bold text-foreground">euquero_ig_webhook</div>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => copyToClipboard("euquero_ig_webhook", "token")} 
                className="rounded-xl h-8 text-xs font-bold gap-1 bg-background shrink-0"
              >
                {copiedField === "token" ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <T>Copy token</T>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground font-semibold">
              Usado para assinar os webhooks de comentários no portal do **Meta Developers (Instagram Graph API → comments)**.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
