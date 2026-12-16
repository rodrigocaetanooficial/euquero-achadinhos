export function apiUrl(path: string): string {
  return path
}

export function api(path: string, init?: RequestInit): Promise<Response> {
  return fetch(apiUrl(path), init)
}

export async function apiJson<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, init)
  const text = await r.text()
  let data: any = null
  if (text) {
    try { data = JSON.parse(text) } catch { /* not JSON */ }
  }
  if (!r.ok) {
    const message = data?.error || data?.message || r.statusText || `Request failed (${r.status})`
    throw new Error(message)
  }
  return (data ?? {}) as T
}
