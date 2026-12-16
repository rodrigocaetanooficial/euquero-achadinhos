import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"
import { HERMES_ENABLED_KEY } from "@/lib/hermes-config"

const KEYS = {
  theme: "hermes_theme",
  trending: "hermes_trending",
  start_hour: "hermes_start_hour",
  end_hour: "hermes_end_hour",
  interval_min: "hermes_interval_min",
  interval_max: "hermes_interval_max",
  jitter_min: "hermes_jitter_min",
  jitter_max: "hermes_jitter_max",
  trending_auto: "hermes_trending_auto",
  enabled: HERMES_ENABLED_KEY,
  // ── Curadoria Inteligente ──
  curation_enabled: "hermes_curation_enabled",
  curation_simulation: "hermes_curation_simulation",
  curation_autopublish: "hermes_curation_autopublish",
  curation_min_score: "hermes_curation_min_score",
  curation_priority_score: "hermes_curation_priority_score",
  curation_review_score: "hermes_curation_review_score",
  curation_below_action: "hermes_curation_below_action",
  curation_blocked_action: "hermes_curation_blocked_action",
  curation_repeat_days: "hermes_curation_repeat_days",
  curation_dup_threshold: "hermes_curation_dup_threshold",
  curation_blocked_categories: "hermes_curation_blocked_categories",
  curation_blocked_keywords: "hermes_curation_blocked_keywords",
  curation_priority_categories: "hermes_curation_priority_categories",
  curation_priority_keywords: "hermes_curation_priority_keywords",
  curation_weights: "hermes_curation_weights",
}

const DEFAULTS: Record<string, string> = {
  theme: `utensilios e gadgets de cozinha
mini eletrodomesticos de cozinha
air fryer e acessorios de cozinha
garrafa termica e copo termico
organizacao de cozinha e despensa
organizador de geladeira e armarios
organizacao de banheiro e lavanderia
organizador de roupas e armario
caixa organizadora e cestos
decoracao minimalista para casa
luminaria led decorativa
luminaria solar para jardim
fita led e luz rgb inteligente
gadgets para casa inteligente
automacao residencial e casa conectada
mini projetor portatil
caixa de som bluetooth
fone bluetooth sem fio
acessorios para celular
carregador wireless e suporte celular
gadgets para escritorio e home office
suporte para notebook ajustavel
camera de seguranca wifi
limpeza domestica pratica
aspirador de po portatil
robo aspirador inteligente
ferramentas eletricas compactas
ferramentas de medicao e multimetro
organizador de porta malas
suporte de celular para carro
brinquedo interativo para pet
comedouro e bebedouro automatico pet
arranhador e cama para gato
secador escova e prancha de cabelo
massageador muscular eletrico
depilador e aparador eletrico
equipamentos para treino em casa
monitor de bebe e camera
esterilizador de mamadeira
brinquedos educativos infantis
itens de praia e camping
acessorios de camping e trilha`,
  trending: `mini projetor smart
luminaria sunset rgb
lavadora de alta pressao portatil
mini impressora termica bluetooth
teclado mecanico rgb
mouse vertical ergonomico
carregador magnetico sem fio
aspirador de mesa portatil
camera wifi 360
robo aspirador
mini seladora eletrica
dispenser automatico de sabao
torneira com sensor
luz led com sensor de movimento
escova eletrica de limpeza
suporte magnetico celular
hub usb c multifuncional
mini compressor de ar digital
balanca digital de cozinha
organizador de cabos magnetico
cafeteira portatil
papel de parede adesivo 3d
maquina de fazer waffles
ventilador de mesa usb`,
  start_hour: "8",
  end_hour: "22",
  interval_min: "60",
  interval_max: "75",
  jitter_min: "0",
  jitter_max: "15",
  trending_auto: "false",
  enabled: "true",
  curation_enabled: "true",
  curation_simulation: "false",
  curation_autopublish: "true",
  curation_min_score: "70",
  curation_priority_score: "80",
  curation_review_score: "60",
  curation_below_action: "review",
  curation_blocked_action: "reject",
  curation_repeat_days: "30",
  curation_dup_threshold: "0.75",
  curation_blocked_categories:
    "alimentos,doces,salgadinhos,bebidas,supermercado,descartaveis,roupas basicas,meias,higiene comum,material escolar,bijuterias,guarda chuva,sem diferencial",
  curation_blocked_keywords:
    "pururuca,torresmo,salgadinho,bala,pirulito,refrigerante,guarda chuva comum,meia,cueca,papel higienico,detergente,sabao em po",
  curation_priority_categories:
    "eletronicos,gadgets,casa inteligente,automacao residencial,eletrodomesticos,eletroportateis,iluminacao led,home office,acessorios gamer,audio,organizacao inteligente,utilidades domesticas,cozinha pratica,ferramentas,automotivo",
  curation_priority_keywords:
    "smart,automatico,wifi,bluetooth,recarregavel,sensor,portatil,digital,led,rgb,sem fio,inteligente,touch,multifuncional,compacto,dobravel",
  curation_weights: JSON.stringify({
    utility: 20, innovation: 20, visual: 15, social: 15,
    reputation: 15, value: 10, ad_quality: 5,
  }),
}

export async function GET() {
  try {
    const rows = await prisma.systemConfig.findMany({
      where: { key: { in: Object.values(KEYS) } },
      select: { key: true, value: true },
    })

    const config: Record<string, string> = { ...DEFAULTS }
    for (const row of rows) {
      config[row.key] = row.value
    }

    const keyToField = Object.fromEntries(
      Object.entries(KEYS).map(([field, key]) => [key, field])
    )

    const result: Record<string, string> = {}
    for (const [field, defaultVal] of Object.entries(DEFAULTS)) {
      const key = KEYS[field as keyof typeof KEYS]
      result[field] = config[key] ?? defaultVal
    }

    return NextResponse.json(result)
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  try {
    const body = await request.json()

    for (const [field, key] of Object.entries(KEYS)) {
      if (body[field] !== undefined) {
        const value = String(body[field])
        const existing = await prisma.systemConfig.findUnique({ where: { key } })
        if (existing) {
          await prisma.systemConfig.update({ where: { key }, data: { value } })
        } else {
          await prisma.systemConfig.create({ data: { key, value } })
        }
      }
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 })
  }
}
