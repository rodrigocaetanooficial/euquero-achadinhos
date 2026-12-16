import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { T } from "@/components/ui/t"
import { tt } from "@/lib/ui-text"
import { getUserLang } from "@/lib/lang-server"
import { Link2, ExternalLink, MousePointerClick, ChevronLeft, ChevronRight, CalendarClock } from "lucide-react"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { CopyButton } from "./copy-button"
import { LinksFilters } from "./links-filters"
import PlatformIcon from "@/components/platform-icon"

const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "http://localhost:3003").replace(/\/$/, "")

const platformColors: Record<string, string> = {
  whatsapp: "#25D366",
  facebook: "#1877F2",
  instagram: "#E4405F",
  telegram: "#0088CC",
  tiktok: "#000000",
  pinterest: "#BD081C",
  "youtube-shorts": "#FF0000",
  direct: "#71717a",
}

const PAGE_SIZE = 50
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

interface PageProps {
  searchParams: Promise<{ search?: string; from?: string; to?: string; page?: string }>
}

function pageHref(sp: { search?: string; from?: string; to?: string }, page: number): string {
  const params = new URLSearchParams()
  if (sp.search) params.set("search", sp.search)
  if (sp.from) params.set("from", sp.from)
  if (sp.to) params.set("to", sp.to)
  if (page > 1) params.set("page", String(page))
  const qs = params.toString()
  return `/links${qs ? `?${qs}` : ""}`
}

export default async function LinksPage({ searchParams }: PageProps) {
  const session = await auth()
  const userId = (session?.user as { id?: string })?.id ?? ""
  const lang = await getUserLang(userId)
  const sp = await searchParams
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1)

  const where: Record<string, unknown> = { userId }
  if (sp.search) {
    where.OR = [
      { productName: { contains: sp.search } },
      { productUrl: { contains: sp.search } },
      { shortCode: { contains: sp.search } },
    ]
  }
  // ponytail: -03:00 fixo (SP sem DST desde 2019); input date não tem hora.
  const createdAt: Record<string, Date> = {}
  if (sp.from && DATE_RE.test(sp.from)) createdAt.gte = new Date(`${sp.from}T00:00:00-03:00`)
  if (sp.to && DATE_RE.test(sp.to)) createdAt.lte = new Date(`${sp.to}T23:59:59.999-03:00`)
  if (Object.keys(createdAt).length > 0) where.createdAt = createdAt

  const [total, links] = await Promise.all([
    prisma.link.count({ where }),
    prisma.link.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        clicks: {
          select: { platform: true },
        },
      },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ])
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const linksWithStats = links.map((l) => {
    const platformCounts: Record<string, number> = {}
    for (const c of l.clicks) {
      const p = c.platform ?? "direct"
      platformCounts[p] = (platformCounts[p] ?? 0) + 1
    }
    const clickTotal = l.clicks.length
    const sortedPlatforms = Object.entries(platformCounts).sort((a, b) => b[1] - a[1])
    return {
      ...l,
      totalClicks: clickTotal,
      platformBreakdown: sortedPlatforms,
      shortUrl: `${siteUrl}/${l.shortCode}`,
    }
  })

  const hasFilter = sp.search || sp.from || sp.to

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Link2 className="w-6 h-6 text-primary shrink-0" />
            <T>Generated links</T>
          </h1>
        </div>
      </div>

      <LinksFilters />

      {linksWithStats.length === 0 ? (
        <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
          <CardContent className="p-16 text-center text-sm font-semibold text-muted-foreground">
            {hasFilter ? <T>No links match your filters.</T> : <T>No links created yet. Publish a product to generate links.</T>}
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {linksWithStats.map((l) => (
              <Card key={l.id} className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md hover:shadow-md hover:-translate-y-[1px] transition-all duration-300 rounded-2xl">
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <Link2 className="w-4.5 h-4.5 text-primary shrink-0" />
                        <a
                          href={l.productUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-bold truncate hover:underline hover:text-primary transition-colors text-foreground"
                          title={l.productName || l.productUrl}
                        >
                          {l.productName || "Produto sem nome"}
                        </a>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-muted-foreground font-medium">
                        <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          <T>Published on</T>{" "}
                          {new Date(l.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" })}{" "}
                          {new Date(l.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <code className="text-xs font-mono font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-lg">
                          {l.shortUrl}
                        </code>
                        <CopyButton text={l.shortUrl} />
                        <a href={l.productUrl} target="_blank" rel="noreferrer">
                          <Button variant="outline" size="icon" className="w-7 h-7 rounded-lg">
                            <ExternalLink className="w-3.5 h-3.5 text-muted-foreground" />
                          </Button>
                        </a>
                      </div>

                      {l.platformBreakdown.length > 0 && (
                        <div className="flex gap-1.5 flex-wrap pt-1">
                          {l.platformBreakdown.map(([platform, count]) => {
                            const color = platformColors[platform] ?? "#888"
                            return (
                              <Badge key={platform} variant="secondary" className="text-xs gap-1.5 py-1 px-2.5 rounded-lg bg-muted/40 border border-border/20">
                                <span className="shrink-0" style={{ color }}>
                                  <PlatformIcon name={platform} size={11} />
                                </span>
                                <span className="font-semibold text-foreground/80">
                                  {platform === "direct" ? "Direto" : platform === "youtube-shorts" ? "YouTube" : platform}
                                </span>
                                <span className="font-bold text-foreground bg-muted px-1.5 py-0.5 rounded-md text-xs">
                                  {count}
                                </span>
                              </Badge>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    {/* Clicks progress bar and total count */}
                    <div className="w-full md:w-60 shrink-0 space-y-2 border-t md:border-t-0 md:border-l border-border/40 pt-4 md:pt-0 md:pl-5 flex flex-col justify-center">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-muted-foreground flex items-center gap-1">
                          <MousePointerClick className="w-3.5 h-3.5 text-emerald-500" />
                          Engajamento
                        </span>
                        <span className="font-extrabold text-foreground">{l.totalClicks} cliques</span>
                      </div>

                      <div className="h-2 rounded-full bg-muted overflow-hidden flex">
                        {l.totalClicks > 0 ? (
                          l.platformBreakdown.map(([platform, count]) => (
                            <div
                              key={platform}
                              className="h-full transition-all"
                              style={{
                                width: `${(count / l.totalClicks) * 100}%`,
                                backgroundColor: platformColors[platform] ?? "#888",
                              }}
                              title={`${platform}: ${count} ${tt("clicks", lang)}`}
                            />
                          ))
                        ) : (
                          <div className="h-full w-full bg-muted/60" />
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-2">
              <Link href={pageHref(sp, page - 1)} aria-disabled={page <= 1} className={page <= 1 ? "pointer-events-none opacity-40" : ""}>
                <Button variant="outline" size="sm" className="h-9 rounded-xl" disabled={page <= 1}>
                  <ChevronLeft className="w-4 h-4" />
                  <T>Previous</T>
                </Button>
              </Link>
              <span className="text-xs font-bold text-muted-foreground">
                <T>Page</T> {page} <T>of</T> {totalPages}
              </span>
              <Link href={pageHref(sp, page + 1)} aria-disabled={page >= totalPages} className={page >= totalPages ? "pointer-events-none opacity-40" : ""}>
                <Button variant="outline" size="sm" className="h-9 rounded-xl" disabled={page >= totalPages}>
                  <T>Next</T>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  )
}
