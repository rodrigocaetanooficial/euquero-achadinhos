"use client"

import { useEffect, useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Loader2, UserRound, ExternalLink, AlertTriangle } from "lucide-react"
import { T, useT } from "@/components/ui/t"
import { api } from "@/lib/api"

export interface TikTokOptions {
  privacy_level: string
  disable_comment: boolean
  disable_duet: boolean
  disable_stitch: boolean
  brand_content: boolean
  brand_organic: boolean
}

interface CreatorInfo {
  connected: boolean
  username?: string
  nickname?: string
  avatar?: string
  privacyLevelOptions?: string[]
  commentDisabled?: boolean
  duetDisabled?: boolean
  stitchDisabled?: boolean
  error?: string
}

interface Preview {
  productName?: string
  price?: number
  imageUrl?: string
  copyResult?: { intro?: string; beneficios?: string; cta?: string; hashtags?: string }
}

const PRIVACY_LABELS: Record<string, string> = {
  PUBLIC_TO_EVERYONE: "Everyone",
  MUTUAL_FOLLOW_FRIENDS: "Friends",
  FOLLOWER_OF_CREATOR: "Followers",
  SELF_ONLY: "Only me",
}

/**
 * Tela de confirmação exigida pelas diretrizes de compartilhamento da TikTok para
 * Direct Post: o criador vê quem está publicando (dados vindos da API), confere a
 * prévia do que vai ao ar, escolhe a privacidade e as interações, decide as
 * divulgações de conteúdo patrocinado e só então autoriza.
 * Nada vem pré-marcado.
 */
export function TikTokConfirm({
  productUrl,
  onCancel,
  onConfirm,
}: {
  productUrl: string
  onCancel: () => void
  onConfirm: (options: TikTokOptions) => void
}) {
  const [info, setInfo] = useState<CreatorInfo | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [loading, setLoading] = useState(true)
  const t = useT()

  const [privacy, setPrivacy] = useState("")
  const [allowComment, setAllowComment] = useState(true)
  const [allowDuet, setAllowDuet] = useState(true)
  const [allowStitch, setAllowStitch] = useState(true)
  const [brandContent, setBrandContent] = useState(false)
  const [brandOrganic, setBrandOrganic] = useState(false)

  // Montado só quando o criador clica em publicar, então o estado já nasce limpo:
  // o efeito apenas busca os dados e atualiza quando a resposta chega.
  useEffect(() => {
    let cancelled = false

    const creator = api("/api/tiktok/creator-info")
      .then((r) => (r.ok ? r.json() : { connected: false }))
      .catch(() => ({ connected: false }))

    const prod = productUrl
      ? api("/api/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: productUrl }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      : Promise.resolve(null)

    Promise.all([creator, prod]).then(([c, p]: [CreatorInfo, Preview | null]) => {
      if (cancelled) return
      setInfo(c)
      setPreview(p)
      // Interações seguem o que o criador já definiu na conta (creator_info)
      setAllowComment(!c.commentDisabled)
      setAllowDuet(!c.duetDisabled)
      setAllowStitch(!c.stitchDisabled)
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [productUrl])

  const caption = preview?.copyResult
    ? [preview.copyResult.intro, preview.copyResult.beneficios, preview.copyResult.cta, preview.copyResult.hashtags]
        .filter(Boolean)
        .join("\n\n")
    : ""

  const privacyOptions = info?.privacyLevelOptions?.length ? info.privacyLevelOptions : ["SELF_ONLY"]

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onCancel() }}>
      <DialogContent className="sm:max-w-xl p-0 gap-0 overflow-hidden rounded-2xl">
        <div className="px-6 pt-6 pb-4">
          <DialogTitle className="text-base font-semibold"><T>Review and post to TikTok</T></DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            <T>Check what will be published and choose who can see it. Nothing is posted until you confirm.</T>
          </DialogDescription>
        </div>

        <div className="max-h-[calc(100vh-11rem)] overflow-y-auto px-6 pb-2 space-y-4">
          {loading && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-6">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> <T>Loading account and preview…</T>
            </div>
          )}

          {!loading && info && !info.connected && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground">
                <T>TikTok account not connected for this user. Connect it in Settings → Platforms to publish here.</T>
              </p>
            </div>
          )}

          {!loading && info?.connected && (
            <>
              {/* Quem está publicando — dados vindos da API da TikTok */}
              <div className="flex items-center gap-3">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={info.avatar} alt={info.nickname || t("TikTok account")} />
                  <AvatarFallback className="bg-muted">
                    <UserRound className="w-5 h-5 text-muted-foreground" />
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-xs uppercase font-semibold text-muted-foreground tracking-wide"><T>Posting as</T></p>
                  <p className="text-sm font-semibold truncate">{info.nickname || info.username}</p>
                  {info.username && <p className="text-xs text-muted-foreground truncate">@{info.username}</p>}
                </div>
              </div>

              {info.error && (
                <p className="text-xs text-red-500">TikTok API: {info.error}</p>
              )}

              <Separator />

              {/* Prévia do que vai ao ar */}
              <div className="space-y-2">
                <p className="text-xs uppercase font-semibold text-muted-foreground tracking-wide"><T>Preview</T></p>
                <div className="flex gap-3 rounded-xl border border-border/50 p-3">
                  {preview?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={preview.imageUrl} alt={preview.productName || t("Product")} className="w-20 h-20 rounded-lg object-cover shrink-0" />
                  ) : (
                    <div className="w-20 h-20 rounded-lg bg-muted shrink-0" />
                  )}
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium leading-snug">{preview?.productName || productUrl}</p>
                    {typeof preview?.price === "number" && (
                      <p className="text-xs text-muted-foreground">R$ {preview.price.toFixed(2).replace(".", ",")}</p>
                    )}
                    <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-3">
                      {caption || t("Caption is generated when publishing.")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Privacidade */}
              <div className="space-y-2">
                <p className="text-xs uppercase font-semibold text-muted-foreground tracking-wide"><T>Who can view this video</T></p>
                <Select value={privacy} onValueChange={(v) => setPrivacy(v ?? "")}>
                  <SelectTrigger className="w-full">
                    {/* Sem isto o gatilho mostra o valor cru da API (PUBLIC_TO_EVERYONE) */}
                    <SelectValue>
                      {(value: string | null) => (value ? t(PRIVACY_LABELS[value] || value) : t("Select who can view"))}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {privacyOptions.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {t(PRIVACY_LABELS[opt] || opt)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  <T>Options are provided by TikTok for this account.</T>
                </p>
              </div>

              {/* Interações */}
              <div className="space-y-3">
                <p className="text-xs uppercase font-semibold text-muted-foreground tracking-wide"><T>Allow users to</T></p>
                <div className="flex items-center justify-between">
                  <Label htmlFor="tt-comment" className="text-sm font-medium"><T>Comment</T></Label>
                  <Switch id="tt-comment" checked={allowComment} disabled={info.commentDisabled} onCheckedChange={setAllowComment} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="tt-duet" className="text-sm font-medium"><T>Duet</T></Label>
                  <Switch id="tt-duet" checked={allowDuet} disabled={info.duetDisabled} onCheckedChange={setAllowDuet} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="tt-stitch" className="text-sm font-medium"><T>Stitch</T></Label>
                  <Switch id="tt-stitch" checked={allowStitch} disabled={info.stitchDisabled} onCheckedChange={setAllowStitch} />
                </div>
              </div>

              {/* Divulgação de conteúdo */}
              <div className="space-y-3">
                <p className="text-xs uppercase font-semibold text-muted-foreground tracking-wide"><T>Disclose post content</T></p>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <Label htmlFor="tt-brand-content" className="text-sm font-medium"><T>Branded content</T></Label>
                    <p className="text-xs text-muted-foreground"><T>Your post is a paid partnership with a brand.</T></p>
                  </div>
                  <Switch id="tt-brand-content" checked={brandContent} onCheckedChange={setBrandContent} />
                </div>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <Label htmlFor="tt-brand-organic" className="text-sm font-medium"><T>Your brand</T></Label>
                    <p className="text-xs text-muted-foreground"><T>You are promoting your own business or brand.</T></p>
                  </div>
                  <Switch id="tt-brand-organic" checked={brandOrganic} onCheckedChange={setBrandOrganic} />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <T>By posting, you agree to TikTok&apos;s</T>{" "}
                  <a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer" className="underline inline-flex items-center gap-0.5">
                    <T>Music Usage Confirmation</T> <ExternalLink className="w-3 h-3" />
                  </a>{" "}
                  <T>and</T>{" "}
                  <a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer" className="underline inline-flex items-center gap-0.5">
                    <T>Branded Content Policy</T> <ExternalLink className="w-3 h-3" />
                  </a>.
                </p>
              </div>
            </>
          )}
        </div>

        <Separator />
        <div className="flex items-center justify-end gap-3 px-6 py-4">
          <Button variant="outline" size="sm" className="rounded-lg" onClick={onCancel}>
            <T>Cancel</T>
          </Button>
          <Button
            size="sm"
            className="rounded-lg font-medium bg-black text-white hover:bg-black/90"
            disabled={loading || !info?.connected || !privacy}
            onClick={() =>
              onConfirm({
                privacy_level: privacy,
                disable_comment: !allowComment,
                disable_duet: !allowDuet,
                disable_stitch: !allowStitch,
                brand_content: brandContent,
                brand_organic: brandOrganic,
              })
            }
          >
            <T>Post to TikTok</T>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
