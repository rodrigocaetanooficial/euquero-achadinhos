import { NextResponse } from "next/server"
import { ZodError } from "zod"

export type ApiHandler<T = unknown> = () => Promise<T | NextResponse>

export function apiHandler<T>(handler: ApiHandler<T>) {
  return async () => {
    try {
      const result = await handler()
      if (result instanceof NextResponse) return result
      return NextResponse.json(result)
    } catch (e: unknown) {
      if (e instanceof ZodError) {
        return NextResponse.json({ error: "Validação falhou", details: e.issues }, { status: 400 })
      }
      if (e instanceof Error) {
        const msg = e.message
        if (msg.includes("Foreign key") || msg.includes("does not exist") || msg.includes("no such table") || msg.includes("no such column")) {
          console.error("[DB schema error]:", msg)
          return NextResponse.json({ error: "Banco de dados precisa de migração. Execute: node prisma/sync-schema.mjs" }, { status: 500 })
        }
        console.error("[API error]:", msg)
        return NextResponse.json({ error: msg }, { status: 500 })
      }
      console.error("[API unknown error]:", e)
      return NextResponse.json({ error: "Erro desconhecido" }, { status: 500 })
    }
  }
}
