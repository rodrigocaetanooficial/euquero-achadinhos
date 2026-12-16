import type { Metadata } from "next"
import HomeContent from "./HomeContent"

export const metadata: Metadata = {
  title: "Eu Quero Achadinhos - Automação de Achadinhos Shopee",
  description:
    "Plataforma SaaS de automação e agendamento de publicações para afiliados Shopee. Publique vídeos e links no TikTok, Instagram, Facebook, Telegram e WhatsApp de forma integrada.",
}

export default function HomePage() {
  return <HomeContent />
}
