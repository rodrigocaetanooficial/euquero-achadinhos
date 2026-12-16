import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { fetchProduct } from "@/lib/shopee"
import { generateCopy, fallbackCopy } from "@/lib/llm"
import { describeCopyProblem, REGENERATE_COPY_INSTRUCTION } from "@/lib/publish-guard"

export async function POST(request: Request) {
  let body: { url?: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 })
  }

  const { url } = body
  if (!url) {
    return NextResponse.json({ error: "URL é obrigatória" }, { status: 400 })
  }

  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  // Carregar configurações da Shopee
  let shopeeAppId = ""
  let shopeeSecret = ""
  try {
    const generalConfig = await prisma.systemConfig.findUnique({ where: { key: "general" } })
    if (generalConfig) {
      const parsed = JSON.parse(generalConfig.value)
      shopeeAppId = parsed.shopeeAppId || ""
      shopeeSecret = parsed.shopeeSecret || ""
    }
  } catch {}

  try {
    const product = await fetchProduct(url, shopeeAppId, shopeeSecret)
    if (!product) {
      return NextResponse.json({ 
        error: "Produto não encontrado ou API do Shopee não configurada." 
      }, { status: 400 })
    }

    // Gerar Copy
    let copyResult = await generateCopy(product.productName, product.price, product.shortLink)
    const copyProblem = describeCopyProblem(copyResult, product.productName, product.price)
    if (copyProblem) {
      // Pré-visualização é a última tela antes de publicar: regenera uma vez e,
      // se continuar genérica, mostra o fallback com nome e preço reais.
      copyResult = await generateCopy(
        product.productName,
        product.price,
        product.shortLink,
        REGENERATE_COPY_INSTRUCTION,
      )
      if (describeCopyProblem(copyResult, product.productName, product.price)) {
        copyResult = fallbackCopy(product.productName, product.price)
      }
    }

    return NextResponse.json({
      success: true,
      productName: product.productName,
      price: product.price,
      imageUrl: product.imageUrl,
      images: product.images,
      shortLink: product.shortLink,
      copyResult
    })
  } catch (e) {
    console.error("[preview fatal]", e)
    return NextResponse.json({ 
      error: `Falha ao carregar pré-visualização: ${(e as Error).message}` 
    }, { status: 500 })
  }
}
