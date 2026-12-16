import { NextResponse } from "next/server"
import crypto from "crypto"
import { authenticate } from "@/lib/auth-utils"

const GQL_ENDPOINT = "https://open-api.affiliate.shopee.com.br/graphql"

function sign(appId: string, secret: string, payload: string) {
  const timestamp = String(Math.floor(Date.now() / 1000))
  const factor = appId + timestamp + payload + secret
  const signature = crypto.createHash("sha256").update(factor).digest("hex")
  return {
    "Content-Type": "application/json",
    Authorization: `SHA256 Credential=${appId},Timestamp=${timestamp},Signature=${signature}`,
  }
}

async function searchProduct(keyword: string) {
  const appId = process.env.SHOPEE_APP_ID
  const secret = process.env.SHOPEE_SECRET
  if (!appId || !secret) throw new Error("SHOPEE_APP_ID/SHOPEE_SECRET não configurados")

  const query = `
    query Search($keyword:String!,$limit:Int!){
      productOfferV2(keyword:$keyword,sortType:2,limit:$limit,page:0){
        nodes{productName,price,imageUrl,offerLink,productLink,sales,commissionRate,commission,shopName,itemId,shopId}
      }
    }`

  const body = JSON.stringify({ query, variables: { keyword, limit: 5 } })
  const headers = sign(appId, secret, body)

  const res = await fetch(GQL_ENDPOINT, { method: "POST", headers, body, signal: AbortSignal.timeout(15000) })
  const data = await res.json()

  if (data.errors) {
    throw new Error(`Shopee API: ${JSON.stringify(data.errors).slice(0, 300)}`)
  }

  return data.data?.productOfferV2?.nodes || []
}

export async function POST(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  try {
    const body = await request.json()
    const { theme, trending } = body

    const keywords = [
      ...(trending || "").split(/[,\n]+/).map((s: string) => s.trim()).filter(Boolean),
      ...(theme || "achadinhos").split(/[,\s]+/).filter((s: string) => s.length > 2),
    ].filter(Boolean).slice(0, 5)

    if (keywords.length === 0) {
      return NextResponse.json({ ok: false, error: "Sem palavras-chave definidas." }, { status: 400 })
    }

    const keyword = keywords.sort(() => Math.random() - 0.5)[0]

    const products = await searchProduct(keyword)

    if (!products.length) {
      return NextResponse.json({ ok: false, error: `Nenhum produto encontrado para "${keyword}"` }, { status: 404 })
    }

    const p = products.sort((a: any, b: any) => (b.sales || 0) - (a.sales || 0))[0]

    const productUrl = p.productLink

    const port = process.env.PORT || 3003
    const cookie = request.headers.get("cookie") || ""

    const execRes = await fetch(`http://localhost:${port}/api/execute`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie,
      },
      body: JSON.stringify({ url: productUrl, source: "hermes" }),
      signal: AbortSignal.timeout(90000),
    })

    const execData = await execRes.json()

    return NextResponse.json({
      ok: true,
      productName: p.productName,
      keyword,
      productUrl,
      executionId: execData.id,
      sales: p.sales,
      price: p.price,
    })
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 })
  }
}
