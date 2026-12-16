import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { getAllPlatforms } from "@/platforms"

export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  try {
    const userPlatforms = await prisma.userPlatform.findMany({
      where: { userId: user.id },
    })

    const allPlatformDefs = getAllPlatforms()
    const diagnostics = []

    for (const up of userPlatforms) {
      const platformDef = allPlatformDefs.find(p => p.id === up.platform)
      if (!platformDef) continue

      let parsedCfg: any = {}
      try {
        parsedCfg = JSON.parse(up.config || "{}")
      } catch {}
      const platformFields = parsedCfg.fields || {}

      let status = "disabled"
      let message = "Plataforma inativa"
      let latency = 0

      if (up.enabled) {
        const start = Date.now()
        try {
          const testRes = await platformDef.testConnection(platformFields)
          latency = Date.now() - start
          status = testRes.ok ? "online" : "offline"
          message = testRes.message || (testRes.ok ? "Conexão ativa" : "Falha na validação")
        } catch (err) {
          latency = Date.now() - start
          status = "offline"
          message = err instanceof Error ? err.message : "Erro interno de conexão"
        }
      }

      diagnostics.push({
        platform: up.platform,
        name: platformDef.name,
        color: platformDef.color,
        enabled: up.enabled,
        status,
        message,
        latency,
        updatedAt: up.updatedAt,
      })
    }

    // Buscar os últimos 8 logs de erros relacionados a este usuário ou ao sistema
    const recentErrors = await prisma.error.findMany({
      where: {
        OR: [
          { execution: { userId: user.id } },
          { source: { in: ["system", "scheduler"] } },
        ]
      },
      orderBy: { timestamp: "desc" },
      take: 8,
      include: {
        execution: {
          select: {
            productName: true,
            id: true
          }
        }
      }
    })

    // Métricas gerais
    const totalExecs = await prisma.execution.count({ where: { userId: user.id } })
    const successExecs = await prisma.execution.count({ where: { userId: user.id, status: "success" } })
    const failedExecs = await prisma.execution.count({ where: { userId: user.id, status: "failed" } })

    // === DIAGNÓSTICO DE MÍDIA & PROXY ===
    let proxyStatus: "online" | "offline" | "error" = "offline"
    let proxyMessage = "Não conectado"
    let proxyLatency = 0
    let shopeeExtractStatus: "success" | "failed" = "failed"
    let shopeeExtractMessage = "Não testado"

    const proxyUrl = process.env.VIDEO_PROXY_URL || "http://127.0.0.1:3002"
    const proxyStart = Date.now()

    // 1. Testa conectividade básica com o proxy
    try {
      const proxyRes = await fetch(`${proxyUrl}/health`, { signal: AbortSignal.timeout(5000) }).catch(() => 
        fetch(`${proxyUrl}/`, { signal: AbortSignal.timeout(5000) })
      )
      proxyLatency = Date.now() - proxyStart
      if (proxyRes.ok) {
        proxyStatus = "online"
        proxyMessage = "Conexão estabelecida com sucesso"
      } else {
        proxyStatus = "error"
        proxyMessage = `Erro de resposta do Proxy: HTTP ${proxyRes.status}`
      }
    } catch (err) {
      proxyLatency = Date.now() - proxyStart
      proxyStatus = "offline"
      proxyMessage = err instanceof Error ? err.message : "Conexão recusada ou timeout"
    }

    // 2. Testa a extração de vídeo de um anúncio Shopee real (usando o anúncio do sapateiro de teste)
    const testShopeeUrl = "https://shopee.com.br/Cola-de-Sapateiro-Profissional-reparo-permanente-i.473817132.21098315018"
    try {
      const { extractVideo } = await import("@/lib/video")
      const extractRes = await extractVideo(testShopeeUrl)
      if (extractRes.hasVideo) {
        shopeeExtractStatus = "success"
        shopeeExtractMessage = `Extração operacional. Vídeo URL: ${extractRes.videoUrl}`
      } else {
        shopeeExtractStatus = "failed"
        shopeeExtractMessage = "Extração retornou vazio (anúncio sem vídeo ou bloqueio antibot ativo)"
      }
    } catch (err) {
      shopeeExtractStatus = "failed"
      shopeeExtractMessage = err instanceof Error ? err.message : "Erro desconhecido na extração"
    }

    return NextResponse.json({
      platforms: diagnostics,
      errors: recentErrors,
      mediaDiagnostics: {
        proxyUrl,
        proxyStatus,
        proxyMessage,
        proxyLatency,
        shopeeExtractStatus,
        shopeeExtractMessage
      },
      stats: {
        totalExecutions: totalExecs,
        successRate: totalExecs > 0 ? Math.round((successExecs / totalExecs) * 100) : 0,
        failureRate: totalExecs > 0 ? Math.round((failedExecs / totalExecs) * 100) : 0,
      }
    })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
