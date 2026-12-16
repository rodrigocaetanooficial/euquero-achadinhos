import { PlatformDefinition } from './types'

import whatsapp from './whatsapp'
import facebook from './facebook'
import instagram from './instagram'
import telegram from './telegram'
import tiktok from './tiktok'
import pinterest from './pinterest'
import youtubeShorts from './youtube-shorts'

const allPlatforms: PlatformDefinition[] = [
  whatsapp,
  facebook,
  instagram,
  telegram,
  tiktok,
  pinterest,
  youtubeShorts,
]

const registry = new Map<string, PlatformDefinition>()
for (const p of allPlatforms) {
  registry.set(p.id, p)
}

export function getPlatform(id: string): PlatformDefinition | undefined {
  return registry.get(id)
}

export function getAllPlatforms(): PlatformDefinition[] {
  return allPlatforms
}

export { allPlatforms }
