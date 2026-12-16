import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

export async function GET(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  try {
    const scheduledPosts = await prisma.scheduledPost.findMany({
      where: { userId: user.id },
      orderBy: { scheduledFor: "asc" },
    })

    // Converter platforms string em JSON parsed array
    const formatted = scheduledPosts.map(post => {
      let platformsArray = []
      try {
        platformsArray = JSON.parse(post.platforms)
      } catch {
        platformsArray = []
      }
      return {
        ...post,
        platforms: platformsArray,
      }
    })

    return NextResponse.json(formatted)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  try {
    const body = await request.json()
    const { productUrl, productName, productImage, platforms, scheduledFor } = body

    if (!productUrl || !platforms || !scheduledFor) {
      return NextResponse.json({ error: "Campos obrigatórios: productUrl, platforms, scheduledFor" }, { status: 400 })
    }

    const post = await prisma.scheduledPost.create({
      data: {
        userId: user.id,
        productUrl,
        productName: productName || null,
        productImage: productImage || null,
        platforms: JSON.stringify(platforms),
        scheduledFor: new Date(scheduledFor),
        status: "pending",
      },
    })

    let platformsArray = []
    try {
      platformsArray = JSON.parse(post.platforms)
    } catch {
      platformsArray = []
    }

    return NextResponse.json({
      ...post,
      platforms: platformsArray,
    })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  try {
    const body = await request.json()
    const { id, scheduledFor, platforms, status } = body

    if (!id) {
      return NextResponse.json({ error: "O campo id é obrigatório" }, { status: 400 })
    }

    // Verificar se o post pertence ao usuário
    const existing = await prisma.scheduledPost.findUnique({
      where: { id }
    })

    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: "Agendamento não encontrado" }, { status: 404 })
    }

    const updateData: any = {}
    if (scheduledFor) updateData.scheduledFor = new Date(scheduledFor)
    if (platforms) updateData.platforms = JSON.stringify(platforms)
    if (status) updateData.status = status

    const updated = await prisma.scheduledPost.update({
      where: { id },
      data: updateData,
    })

    let platformsArray = []
    try {
      platformsArray = JSON.parse(updated.platforms)
    } catch {
      platformsArray = []
    }

    return NextResponse.json({
      ...updated,
      platforms: platformsArray,
    })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  try {
    const { searchParams } = new URL(request.url)
    const id = searchParams.get("id")

    if (!id) {
      return NextResponse.json({ error: "O parâmetro id é obrigatório na URL" }, { status: 400 })
    }

    const existing = await prisma.scheduledPost.findUnique({
      where: { id }
    })

    if (!existing || existing.userId !== user.id) {
      return NextResponse.json({ error: "Agendamento não encontrado" }, { status: 404 })
    }

    await prisma.scheduledPost.delete({
      where: { id }
    })

    return NextResponse.json({ success: true })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
