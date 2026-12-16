import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

export async function GET(request: Request) {
  const authed = await authenticate(request)
  if (authed instanceof NextResponse) return authed

  const host = request.headers.get("host") || "localhost:3000"
  const protocol = request.headers.get("x-forwarded-proto") || "http"
  const baseUrl = `${protocol}://${host}`

  try {
    // Buscar posts agendados pendentes que deveriam ter sido executados
    const now = new Date()
    const scheduled = await prisma.scheduledPost.findMany({
      where: {
        status: "pending",
        scheduledFor: {
          lte: now,
        },
      },
      include: {
        user: true,
      },
      take: 10, // Processa em lote pequeno para evitar timeouts
    })

    if (scheduled.length === 0) {
      return NextResponse.json({ message: "Nenhum post agendado pendente encontrado." })
    }

    const results = []

    for (const post of scheduled) {
      // 1. Atualizar status para running
      await prisma.scheduledPost.update({
        where: { id: post.id },
        data: { status: "running" },
      })

      try {
        let platformsArray = []
        try {
          platformsArray = JSON.parse(post.platforms)
        } catch {
          platformsArray = []
        }

        // 2. Chamar a API de execução interna usando a API Key do usuário
        const executeRes = await fetch(`${baseUrl}/api/execute`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${post.user.apiKey}`,
          },
          body: JSON.stringify({
            url: post.productUrl,
            platforms: platformsArray,
            source: "scheduler",
          }),
        })

        if (!executeRes.ok) {
          const errData = await executeRes.json()
          throw new Error(errData.error || "Erro ao acionar execução de publicação")
        }

        const resData = await executeRes.json()

        // 3. Atualizar status para executed
        await prisma.scheduledPost.update({
          where: { id: post.id },
          data: {
            status: "executed",
            executionId: resData.id,
          },
        })

        results.push({
          id: post.id,
          productName: post.productName,
          status: "success",
          executionId: resData.id,
        })
      } catch (e) {
        // Marcar como falhado
        await prisma.scheduledPost.update({
          where: { id: post.id },
          data: { status: "failed" },
        })

        // Registrar erro do agendamento
        await prisma.error.create({
          data: {
            level: "error",
            message: `Falha ao processar agendamento (${post.productName || post.id}): ${(e as Error).message}`,
            source: "scheduler",
            details: (e as Error).stack || null,
          },
        })

        results.push({
          id: post.id,
          productName: post.productName,
          status: "failed",
          error: (e as Error).message,
        })
      }
    }

    return NextResponse.json({
      message: `Processado ${scheduled.length} posts agendados.`,
      results,
    })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
