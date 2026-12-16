// Refresh do token do TikTok num só lugar.
// O token do banco expira em 24h; publish, testConnection e creator-info precisam
// renovar antes de chamar a API. Duplicar isso em cada ponto já causou divergência.

export interface TikTokFields {
  access_token?: string
  refresh_token?: string
  client_key?: string
  client_secret?: string
  [key: string]: string | undefined
}

/**
 * Devolve um access_token utilizável: tenta renovar com o refresh_token e cai
 * no token do banco se não houver credenciais de refresh (comportamento antigo).
 */
export async function activeTikTokToken(fields: TikTokFields, timeoutMs = 15000): Promise<string> {
  const accessToken = fields.access_token || ""
  const { refresh_token: refreshToken, client_key: clientKey, client_secret: clientSecret } = fields
  if (!refreshToken || !clientKey || !clientSecret) return accessToken

  try {
    const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) {
      console.warn("[tiktok token refresh failed]", res.status, await res.text())
      return accessToken
    }
    const data = (await res.json()) as { access_token?: string }
    return data.access_token || accessToken
  } catch (e) {
    console.error("[tiktok token refresh connection failed]", e)
    return accessToken
  }
}
