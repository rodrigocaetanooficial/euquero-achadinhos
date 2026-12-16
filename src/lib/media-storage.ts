import fs from "fs"
import path from "path"

/**
 * Raízes de mídia candidatas, na ordem de preferência.
 *
 * O app já rodou com caminhos diferentes ao longo do tempo (MEDIA_STORAGE_PATH
 * ausente → `../../media` relativo ao cwd; depois /opt/media). Sem a lista de
 * candidatos, um arquivo gravado sob o caminho antigo passa a responder 404
 * depois de qualquer mudança de ambiente — foi assim que os overlays de vídeo
 * "sumiram" da biblioteca.
 */
export function mediaRoots(): string[] {
  const roots: string[] = []
  if (process.env.MEDIA_STORAGE_PATH) roots.push(process.env.MEDIA_STORAGE_PATH)
  roots.push(path.resolve(process.cwd(), "media"))
  roots.push(path.resolve(process.cwd(), "..", "..", "media"))
  roots.push("/opt/media")
  return Array.from(new Set(roots))
}

const SUBDIRS = ["music", "overlays", "video", ""]

/** Caminho absoluto do arquivo, ou null se não existir em nenhuma raiz. */
export function findMediaFile(storageKey: string): string | null {
  if (!storageKey) return null
  const safe = path.basename(storageKey)
  for (const root of mediaRoots()) {
    for (const dir of SUBDIRS) {
      const candidate = dir ? path.join(root, dir, safe) : path.join(root, safe)
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
      } catch {
        // raiz inacessível — segue para a próxima
      }
    }
  }
  return null
}

/** true quando o arquivo físico não existe (linha órfã no banco). */
export function isMediaFileMissing(storageKey: string): boolean {
  return findMediaFile(storageKey) === null
}

export type ByteRange = { start: number; end: number } | "invalid" | null

/**
 * Interpreta o header Range contra o tamanho do arquivo.
 *  - null       → sem header (responde 200 com o arquivo inteiro)
 *  - "invalid"  → 416 (range não satisfazível)
 *  - {start,end}→ 206, índices INCLUSIVOS
 */
export function parseRange(header: string | null, size: number): ByteRange {
  if (!header) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match) return "invalid"

  const rawStart = match[1]
  const rawEnd = match[2]
  if (!rawStart && !rawEnd) return "invalid"

  let start: number
  let end: number

  if (!rawStart) {
    // sufixo: últimos N bytes
    const suffix = parseInt(rawEnd, 10)
    if (!Number.isFinite(suffix) || suffix <= 0) return "invalid"
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = parseInt(rawStart, 10)
    end = rawEnd ? parseInt(rawEnd, 10) : size - 1
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) return "invalid"
  }

  if (size <= 0 || start >= size) return "invalid"
  return { start, end: Math.min(end, size - 1) }
}
