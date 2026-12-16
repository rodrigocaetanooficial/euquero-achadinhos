"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useT } from "@/components/ui/t"
import { useCallback } from "react"

// Mesmo padrão de ExecutionsFilters: escreve na URL, a página (server)
// lê os params e filtra no banco. Sem estado local para sincronizar.
export function LinksFilters() {
  const t = useT()
  const router = useRouter()
  const searchParams = useSearchParams()

  const updateFilters = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString())
      for (const [key, value] of Object.entries(updates)) {
        if (value) params.set(key, value)
        else params.delete(key)
      }
      params.delete("page")
      router.push(`/links?${params.toString()}`)
    },
    [router, searchParams],
  )

  const hasFilter = searchParams.get("search") || searchParams.get("from") || searchParams.get("to")

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-card/40 backdrop-blur-md border border-border/40 p-2.5 rounded-2xl shadow-2xs">
      <div className="relative flex-1 group">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary transition-colors" />
        <Input
          defaultValue={searchParams.get("search") ?? ""}
          onChange={(e) => {
            const value = e.target.value
            setTimeout(() => {
              if (e.target.value === value) {
                updateFilters({ search: value })
              }
            }, 300)
          }}
          placeholder={t("Search by product, URL or code...")}
          className="pl-9 h-10 rounded-xl bg-muted/10 border-border/40 focus:bg-background transition-all placeholder:text-muted-foreground/70"
        />
      </div>

      <div className="flex items-center gap-2">
        <Input
          type="date"
          defaultValue={searchParams.get("from") ?? ""}
          onChange={(e) => updateFilters({ from: e.target.value })}
          aria-label={t("Start date")}
          title={t("Start date")}
          className="h-10 w-auto rounded-xl bg-muted/10 border-border/40 focus:bg-background transition-all"
        />
        <span className="text-muted-foreground text-xs font-bold">—</span>
        <Input
          type="date"
          defaultValue={searchParams.get("to") ?? ""}
          onChange={(e) => updateFilters({ to: e.target.value })}
          aria-label={t("End date")}
          title={t("End date")}
          className="h-10 w-auto rounded-xl bg-muted/10 border-border/40 focus:bg-background transition-all"
        />
        {hasFilter && (
          <Button variant="outline" size="sm" className="h-10 rounded-xl shrink-0" onClick={() => router.push("/links")}>
            {t("Clear")}
          </Button>
        )}
      </div>
    </div>
  )
}
