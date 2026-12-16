import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

/**
 * Fluxo de conexao do Instagram pelo Facebook Login (caminho da Pagina).
 *
 * GET /api/instagram/connect?step=start  -> login Meta
 * GET /api/instagram/connect?code=XXX    -> lista as Paginas do usuario (selecao de ativo)
 * GET /api/instagram/connect?page=ID     -> salva a Pagina escolhida + conta IG vinculada
 *
 * Substitui o antigo /api/meta-oauth, que so jogava um token num textarea.
 */

const APP_ID = process.env.META_APP_ID || ""
const APP_SECRET = process.env.META_APP_SECRET || ""
const GRAPH = "https://graph.facebook.com/v22.0"
// Este URI ja esta registrado no app (era o do fluxo antigo). Registrar um novo
// exigiria mexer no painel; reusar o existente nao. Se um dia trocar, adicione o
// novo em Login do Facebook > Configuracoes > URIs de redirecionamento OAuth.
const REDIRECT_URI = "https://example.com/api/meta-oauth"

const SCOPES = [
  "instagram_basic",
  "instagram_manage_comments",
  "instagram_manage_messages",
  "instagram_content_publish",
  "pages_show_list",
  "pages_read_engagement",
  "pages_manage_metadata",
].join(",")

export async function GET(request: NextRequest) {
  // Exige sessao: sem isso qualquer um poderia sobrescrever a conta conectada.
  // Host publico explicito: atras do proxy o request.url e o endereco interno.
  const user = await authenticate(request)
  if (user instanceof NextResponse) {
    const base = process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || "https://example.com"
    return NextResponse.redirect(new URL("/login", base))
  }

  const q = new URL(request.url).searchParams

  if (!APP_ID || !APP_SECRET) {
    return html("Configuration incomplete", `<div class="err">Set <code>META_APP_ID</code> and <code>META_APP_SECRET</code> in the server .env file.</div>`)
  }

  // 1. Login Meta
  if (q.get("step") === "start") {
    const url = new URL("https://www.facebook.com/v22.0/dialog/oauth")
    url.searchParams.set("client_id", APP_ID)
    url.searchParams.set("redirect_uri", REDIRECT_URI)
    url.searchParams.set("response_type", "code")
    url.searchParams.set("scope", SCOPES)
    return NextResponse.redirect(url.toString())
  }

  if (q.get("error")) {
    return html("Authorization error", `<div class="err">${esc(q.get("error_description") || q.get("error") || "")}</div>`)
  }

  // 2. Callback: troca o code e mostra as Paginas para escolher
  const code = q.get("code")
  if (code) {
    const userToken = await exchange(code)
    if (!userToken) return html("Failed", `<div class="err">Could not exchange the code for a token.</div><a href="/api/instagram/connect?step=start">Try again</a>`)

    const pages = await listPages(userToken)
    if (!pages.length) {
      return html("No Page found", `<div class="warn">The signed-in account does not manage any Page with a linked Instagram account.</div><a href="/api/instagram/connect?step=start">Try again</a>`)
    }

    const cards = pages.map(p => `
      <a class="page" href="/api/instagram/connect?page=${encodeURIComponent(p.id)}">
        <div>
          <strong>${esc(p.name)}</strong>
          <span>${p.ig ? "@" + esc(p.ig.username) + " · Instagram connected" : "no linked Instagram"}</span>
        </div>
        ${p.ig ? '<span class="ok-badge">Use</span>' : '<span class="bad-badge">Unavailable</span>'}
      </a>`).join("")

    const res = html("Choose the Page", `
      <p class="sub">Step 2 of 2 — select the asset to be managed.</p>
      ${cards}`)
    // Token do usuario fica em cookie httpOnly (nao vai na URL/historico), so por 10 min
    res.cookies.set("ig_connect_utok", userToken, {
      httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 600,
    })
    return res
  }

  // 3. Salvou a Pagina escolhida (token vem do cookie, nao da URL)
  const pageId = q.get("page")
  if (pageId) {
    const userToken = request.cookies.get("ig_connect_utok")?.value
    if (!userToken) {
      return html("Session expired", `<p class="sub">Please connect again.</p><a class="btn" href="/api/instagram/connect?step=start">Start over</a>`)
    }

    const pages = await listPages(userToken)
    const chosen = pages.find(p => p.id === pageId)
    if (!chosen) return html("Page not found", `<a class="btn" href="/api/instagram/connect?step=start">Start over</a>`)

    const ig = chosen.ig
    if (!ig) return html("No linked Instagram account", `<div class="err">This Page has no linked Instagram account.</div><a class="btn" href="/api/instagram/connect?step=start">Choose another</a>`)

    // Salva na mesma estrutura que o resto do app ja le (fields.access_token /
    // fields.ig_user_id) — e SO para o usuario desta sessao.
    // Antes esta rota varria TODAS as linhas de 'instagram' e sobrescrevia o
    // token de todos os usuarios; e quem nao tinha linha (conta nova, como a do
    // revisor) ficava sem plataforma nenhuma, travando a publicacao com
    // "Nenhuma plataforma habilitada."
    const userId = user.id
    const existing = await prisma.userPlatform.findUnique({
      where: { userId_platform: { userId, platform: "instagram" } },
    })
    let cfg: Record<string, unknown> = {}
    try { cfg = JSON.parse(existing?.config || "{}") } catch {}
    const fields = { ...((cfg.fields as Record<string, string>) || {}), access_token: chosen.access_token, ig_user_id: ig.id, page_id: pageId, app_id: APP_ID }
    await prisma.userPlatform.upsert({
      where: { userId_platform: { userId, platform: "instagram" } },
      create: { userId, platform: "instagram", enabled: true, config: JSON.stringify({ ...cfg, fields }) },
      update: { enabled: true, config: JSON.stringify({ ...cfg, fields }) },
    })

    const res = html("Connected", `
      <div class="ok-box">Instagram connected: <strong>@${esc(ig.username)}</strong> · account enabled for publishing</div>
      <p class="sub">This account is enabled for publishing.</p>
      <a class="btn" href="/publish">Go to the app</a>`)
    res.cookies.delete("ig_connect_utok")
    return res
  }

  return html("Connect Instagram", `
    <p class="sub">Step 1 of 2 — sign in with the account that manages the Page.</p>
    <a class="btn" href="/api/instagram/connect?step=start">Continue with Facebook</a>`)
}

// ─── Helpers ────────────────────────────────────────────────────────────────

async function exchange(code: string): Promise<string | null> {
  try {
    const r = await fetch(`${GRAPH}/oauth/access_token?client_id=${APP_ID}&client_secret=${APP_SECRET}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&code=${encodeURIComponent(code)}`)
    const j = await r.json() as { access_token?: string }
    if (!j.access_token) return null
    // troca por token de 60 dias
    const ll = await fetch(`${GRAPH}/oauth/access_token?grant_type=fb_exchange_token&client_id=${APP_ID}&client_secret=${APP_SECRET}&fb_exchange_token=${j.access_token}`)
    const lj = await ll.json() as { access_token?: string }
    return lj.access_token || j.access_token
  } catch { return null }
}

async function listPages(userToken: string) {
  try {
    const r = await fetch(`${GRAPH}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=50&access_token=${encodeURIComponent(userToken)}`)
    const j = await r.json() as { data?: Array<{ id: string; name: string; access_token: string; instagram_business_account?: { id: string; username: string } }> }
    return (j.data || []).map(p => ({ id: p.id, name: p.name, access_token: p.access_token, ig: p.instagram_business_account || null }))
  } catch { return [] }
}

function esc(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
}

function html(title: string, body: string): NextResponse {
  return new NextResponse(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#0f0f11;color:#e4e4e7;min-height:100vh;padding:2rem 1rem}
.card{background:#18181b;border:1px solid #27272a;border-radius:16px;padding:2rem;max-width:640px;margin:0 auto}
h1{font-size:1.3rem;font-weight:700;margin-bottom:1rem;color:#f4f4f5}
p.sub{font-size:.875rem;color:#a1a1aa;margin-bottom:1.25rem;line-height:1.6}
code{background:#27272a;padding:1px 6px;border-radius:4px;font-family:monospace;color:#34d399}
.btn{display:inline-block;background:linear-gradient(135deg,#1d4ed8,#7c3aed);color:#fff;padding:.8rem 2rem;border-radius:10px;font-weight:700;text-decoration:none}
.page{display:flex;align-items:center;justify-content:space-between;gap:1rem;background:#09090b;border:1px solid #27272a;border-radius:12px;padding:1rem;margin-bottom:.75rem;text-decoration:none}
.page:hover{border-color:#3b82f6}
.page strong{display:block;color:#f4f4f5;font-size:.95rem}
.page span{display:block;color:#71717a;font-size:.8rem;margin-top:.2rem}
.ok-badge{background:#052e16;color:#34d399;border:1px solid #166534;border-radius:6px;padding:.25rem .6rem;font-size:.75rem;font-weight:700}
.bad-badge{background:#1f0a0a;color:#f87171;border:1px solid #7f1d1d;border-radius:6px;padding:.25rem .6rem;font-size:.75rem;font-weight:700}
.ok-box{background:#052e16;border:1px solid #166534;color:#34d399;padding:.875rem 1rem;border-radius:10px;font-size:.875rem;margin-bottom:1.25rem}
.err{background:#1f0a0a;border:1px solid #7f1d1d;color:#f87171;padding:.875rem 1rem;border-radius:10px;font-size:.875rem;margin-bottom:1.25rem}
.warn{background:#1a1200;border:1px solid #713f12;color:#fbbf24;padding:.875rem 1rem;border-radius:10px;font-size:.875rem;margin-bottom:1.25rem}
</style></head>
<body><div class="card"><h1>${esc(title)}</h1>${body}</div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } })
}
