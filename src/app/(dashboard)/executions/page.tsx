import { Card, CardContent } from "@/components/ui/card"
import { prisma } from "@/lib/prisma"
import { auth } from "@/lib/auth"
import { ExecutionsFilters } from "./filters"
import { ExecutionItem } from "./execution-item"
import { History, Inbox } from "lucide-react"
import { T } from "@/components/ui/t"

interface PageProps {
  searchParams: Promise<{ search?: string; status?: string }>
}

export default async function ExecutionsPage({ searchParams }: PageProps) {
  const session = await auth()
  const userId = (session?.user as { id?: string })?.id ?? ""
  const sp = await searchParams

  const where: Record<string, unknown> = { userId }
  if (sp.status && sp.status !== "all") {
    where.status = sp.status
  }
  if (sp.search) {
    where.OR = [
      { productName: { contains: sp.search } },
      { url: { contains: sp.search } },
      { link: { shortCode: { contains: sp.search } } },
    ]
  }

  const [executions, stats] = await Promise.all([
    prisma.execution.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        results: {
          select: { platform: true, status: true, errorMessage: true, publishedUrl: true },
        },
        link: { select: { shortCode: true } },
        errors: { orderBy: { timestamp: "desc" } }
      },
    }),
    prisma.execution.groupBy({
      by: ["status"],
      where: { userId },
      _count: true,
    }),
  ])

  const statusCounts: Record<string, number> = {}
  for (const s of stats) {
    statusCounts[s.status] = s._count
  }

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
          <History className="w-6 h-6 text-primary shrink-0" />
          <T>Execution History</T>
        </h1>
      </div>

      <ExecutionsFilters currentStatus={sp.status ?? "all"} />

      {/* Main executions card list */}
      <Card className="shadow-md border-border/40 bg-card/45 backdrop-blur-md overflow-hidden rounded-2xl">
        <CardContent className="p-0">
          {executions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-muted/20 border border-border/20 flex items-center justify-center text-muted-foreground/50">
                <Inbox className="w-6 h-6" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-foreground"><T>No executions recorded</T></p>
                <p className="text-xs text-muted-foreground max-w-[320px] leading-relaxed">
                  {sp.search 
                    ? "<T>No post matches your product or code search.</T>" 
                    : "Comece colando links de produtos na central para iniciar a automação."}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border/30">
              {executions.map((exec) => (
                <ExecutionItem key={exec.id} exec={exec} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
