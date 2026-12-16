import { prisma } from "@/lib/prisma"

export const HERMES_ENABLED_KEY = "hermes_enabled"

/**
 * A automação Hermes está ligada?
 *
 * O toggle fica em Configurações → Automação. Sem esta checagem, desligar a
 * automação só impedia a geração da fila de amanhã: a fila já gerada continuava
 * sendo publicada pelo cron. Default: ligada (linha ausente no banco).
 */
export async function isHermesEnabled(): Promise<boolean> {
  const row = await prisma.systemConfig.findUnique({ where: { key: HERMES_ENABLED_KEY } })
  return (row?.value ?? "true") !== "false"
}
