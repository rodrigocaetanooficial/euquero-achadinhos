"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useT } from "@/components/ui/t"
import { useCallback } from "react"

const statuses = [
  { key: "all", label: "All" },
  { key: "success", label: "Success" },
  { key: "partial", label: "Partial" },
  { key: "failed", label: "Failed" },
]

export function ExecutionsFilters({ currentStatus }: { currentStatus: string }) {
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
      router.push(`/executions?${params.toString()}`)
    },
    [router, searchParams],
  )

  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-card/40 backdrop-blur-md border border-border/40 p-2.5 rounded-2xl shadow-2xs">
      {/* Search Input Box */}
      <div className="relative flex-1 max-w-md group">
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
          placeholder={t("Search by product or URL...")}
          className="pl-9 h-10 rounded-xl bg-muted/10 border-border/40 focus:bg-background transition-all placeholder:text-muted-foreground/70"
        />
      </div>

      {/* Status Buttons Segment */}
      <div className="flex gap-1.5 overflow-x-auto p-0.5">
        {statuses.map((s) => {
          const isActive = currentStatus === s.key
          return (
            <Button
              key={s.key}
              variant={isActive ? "default" : "outline"}
              size="sm"
              className={`h-9 px-4 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                isActive 
                  ? "shadow-sm shadow-primary/10" 
                  : "bg-muted/5 border-border/30 text-muted-foreground hover:text-foreground hover:bg-muted/20"
              }`}
              onClick={() => updateFilters({ status: s.key === "all" ? "" : s.key })}
            >
              {t(s.label)}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
