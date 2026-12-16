"use client"

import { useState } from "react"
import Link from "next/link"
import { 
  ArrowRight, 
  Globe, 
  Zap, 
  Calendar, 
  Share2, 
  BarChart3, 
  Link2, 
  ShieldCheck, 
  Sparkles,
  ChevronRight
} from "lucide-react"

export default function HomeContent() {
  const [lang, setLang] = useState<'pt' | 'en'>('en')
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  // English texts
  const en = {
    nav: {
      features: "Features",
      integration: "TikTok API",
      howItWorks: "How it Works",
      enter: "Access Platform"
    },
    hero: {
      tag: "All-in-One Affiliate Platform",
      title: "Automate your Shopee Finds & Affiliate Posts",
      subtitle: "Convert product links, schedule videos, and auto-publish to TikTok, Instagram, Facebook, WhatsApp, and Telegram in seconds.",
      ctaPrimary: "Start Free",
      ctaSecondary: "Learn More",
    },
    features: {
      title: "Powerful Features for Affiliate Growth",
      subtitle: "Everything you need to manage and scale your affiliate channels from a single dashboard.",
      items: [
        {
          title: "Affiliate Link Converter",
          desc: "Paste any Shopee product link and instantly generate your trackable, shortened affiliate link with your custom ref tags.",
          icon: Link2
        },
        {
          title: "Automated Scheduling",
          desc: "Plan your calendar ahead. Schedule posts and videos at peak engagement hours to keep your channels active 24/7.",
          icon: Calendar
        },
        {
          title: "Multiplatform Posting",
          desc: "Post your video content and affiliate links simultaneously to TikTok, Instagram Reels, Facebook, Telegram channels, and WhatsApp groups.",
          icon: Share2
        },
        {
          title: "Advanced Analytics",
          desc: "Track every click and view. Analyze which platforms, categories, and products are driving the most commission for you.",
          icon: BarChart3
        }
      ]
    },
    tiktokSection: {
      badge: "Official Integration",
      title: "Secure & Compliant TikTok Integration",
      desc1: "Our platform connects to your TikTok account via official, secure APIs using the TikTok Login Kit. We do not store or ask for your password.",
      desc2: "We utilize the official TikTok Content Posting API, allowing you to schedule and publish video content directly from our dashboard safely and in compliance with TikTok's Developer Policies.",
      keypoint1: "100% Secure OAuth 2.0 Connection",
      keypoint2: "Direct Video Upload & Scheduling",
      keypoint3: "No passwords stored",
      keypoint4: "Fully compliant with developer terms"
    },
    howItWorks: {
      title: "How It Works",
      subtitle: "Get started in 3 simple steps",
      steps: [
        {
          step: "01",
          title: "Connect Accounts",
          desc: "Log in and connect your social profiles (TikTok, Instagram, etc.) securely via official OAuth integration."
        },
        {
          step: "02",
          title: "Import & Convert",
          desc: "Upload your product videos, add the product URL, and we will automatically create your affiliate link."
        },
        {
          step: "03",
          title: "Schedule & Publish",
          desc: "Select the channels, schedule the posting times, and watch your links auto-publish and generate revenue."
        }
      ]
    },
    cta: {
      title: "Ready to scale your affiliate channels?",
      subtitle: "Join hundreds of creators who automate their workflow and focus on what matters most: finding hot products.",
      button: "Enter Platform"
    },
    footer: {
      rights: "© 2026 Eu Quero Achadinhos. All rights reserved.",
      privacy: "Privacy Policy",
      terms: "Terms of Service",
      deletion: "Data Deletion"
    }
  }

  // Portuguese texts
  const pt = {
    nav: {
      features: "Recursos",
      integration: "Integração TikTok",
      howItWorks: "Como Funciona",
      enter: "Acessar Plataforma"
    },
    hero: {
      tag: "Plataforma Tudo-em-Um para Afiliados",
      title: "Automatize seus Achadinhos Shopee e Redes Sociais",
      subtitle: "Converta links de produtos, agende vídeos e publique automaticamente no TikTok, Instagram, Facebook, WhatsApp e Telegram em segundos.",
      ctaPrimary: "Começar Grátis",
      ctaSecondary: "Saber Mais",
    },
    features: {
      title: "Recursos Poderosos para Crescer seu Canal",
      subtitle: "Tudo o que você precisa para gerenciar e escalar seus canais de afiliados a partir de um único painel.",
      items: [
        {
          title: "Conversor de Links de Afiliado",
          desc: "Cole qualquer link de produto Shopee e gere instantaneamente seu link de afiliado rastreável e encurtado com suas tags de comissão.",
          icon: Link2
        },
        {
          title: "Agendamento Automatizado",
          desc: "Planeje seu calendário com antecedência. Agende postagens e vídeos nos horários de maior engajamento para manter seus canais ativos 24/7.",
          icon: Calendar
        },
        {
          title: "Publicação Multiplataforma",
          desc: "Envie seus vídeos e links de afiliados simultaneamente para o TikTok, Instagram Reels, Facebook, canais do Telegram e grupos do WhatsApp.",
          icon: Share2
        },
        {
          title: "Analytics Avançado",
          desc: "Acompanhe cada clique e visualização. Analise quais redes, categorias e produtos estão gerando mais comissões para você.",
          icon: BarChart3
        }
      ]
    },
    tiktokSection: {
      badge: "Integração Oficial",
      title: "Conexão Segura e Homologada com o TikTok",
      desc1: "Nossa plataforma conecta-se à sua conta do TikTok usando APIs oficiais e seguras através do Login Kit do TikTok. Nós nunca guardamos ou solicitamos sua senha.",
      desc2: "Utilizamos a API oficial de Postagem de Conteúdo (Content Posting API), permitindo que você agende e publique vídeos diretamente do nosso painel com total segurança e em total conformidade com as Políticas de Desenvolvedores do TikTok.",
      keypoint1: "Conexão Segura via OAuth 2.0",
      keypoint2: "Publicação Direta de Vídeos",
      keypoint3: "Sem armazenamento de senhas",
      keypoint4: "Totalmente em conformidade com as regras"
    },
    howItWorks: {
      title: "Como Funciona",
      subtitle: "Comece a automatizar em 3 passos simples",
      steps: [
        {
          step: "01",
          title: "Conecte as Redes",
          desc: "Faça login no painel e conecte suas redes sociais (TikTok, Instagram, etc.) de forma segura através dos portais oficiais."
        },
        {
          step: "02",
          title: "Envie e Converta",
          desc: "Faça o upload do vídeo do achadinho, insira o link do produto Shopee e nós geraremos seu link personalizado de afiliado."
        },
        {
          step: "03",
          title: "Agende e Publique",
          desc: "Escolha em quais canais postar, defina os horários de agendamento e a plataforma publica automaticamente para você."
        }
      ]
    },
    cta: {
      title: "Pronto para escalar seus canais de achadinhos?",
      subtitle: "Junte-se a centenas de criadores que automatizam seu fluxo de trabalho e focam no que importa: achar produtos virais.",
      button: "Acessar Plataforma"
    },
    footer: {
      rights: "© 2026 Eu Quero Achadinhos. Todos os direitos reservados.",
      privacy: "Política de Privacidade",
      terms: "Termos de Serviço",
      deletion: "Exclusão de Dados"
    }
  }

  const t = lang === 'en' ? en : pt

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-orange-500 selection:text-white">
      {/* NAVBAR */}
      <header className="sticky top-0 z-50 w-full border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl h-16 items-center justify-between px-6">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <img 
              src="/euquero-logo.webp" 
              alt="Logo Eu Quero Achadinhos" 
              width={32}
              height={32}
              className="h-8 w-8 object-contain rounded-md"
            />
            <span className="font-extrabold text-xl tracking-tight bg-gradient-to-r from-orange-600 to-amber-500 bg-clip-text text-transparent">
              Eu Quero Achadinhos
            </span>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#features" className="transition-colors hover:text-orange-600">{t.nav.features}</a>
            <a href="#tiktok" className="transition-colors hover:text-orange-600">{t.nav.integration}</a>
            <a href="#how-it-works" className="transition-colors hover:text-orange-600">{t.nav.howItWorks}</a>
          </nav>

          {/* Controls & CTA (Desktop only) */}
          <div className="hidden md:flex items-center gap-4">
            {/* Language Selector */}
            <button
              onClick={() => setLang(lang === 'en' ? 'pt' : 'en')}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors cursor-pointer"
              title={lang === 'en' ? 'Mudar para Português' : 'Switch to English'}
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <span>{lang === 'en' ? 'PT-BR' : 'EN'}</span>
            </button>

            {/* Login Link */}
            <Link
              href="/settings/platforms"
              className="rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-orange-500 transition-colors"
            >
              {t.nav.enter}
            </Link>
          </div>

          {/* Controls & Hamburger (Mobile only) */}
          <div className="flex items-center gap-2 md:hidden">
            {/* Language Selector (Mobile) */}
            <button
              onClick={() => setLang(lang === 'en' ? 'pt' : 'en')}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors cursor-pointer"
              title={lang === 'en' ? 'Mudar para Português' : 'Switch to English'}
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              <span>{lang === 'en' ? 'PT' : 'EN'}</span>
            </button>

            {/* Hamburger Button */}
            <button
              onClick={() => setIsMenuOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              aria-label="Open Menu"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE MENU SIDEBAR (OFF-CANVAS) */}
      {isMenuOpen && (
        <div className="relative z-50 md:hidden" role="dialog" aria-modal="true">
          {/* Backdrop Overlay */}
          <div 
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity duration-300" 
            onClick={() => setIsMenuOpen(false)}
          />

          {/* Sliding Drawer */}
          <div className="fixed inset-y-0 right-0 z-50 w-full max-w-xs bg-white p-6 shadow-xl flex flex-col justify-between transition-transform duration-300 ease-in-out">
            <div>
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-5">
                <Link href="/" className="flex items-center gap-2" onClick={() => setIsMenuOpen(false)}>
                  <img 
                    src="/euquero-logo.webp" 
                    alt="Logo" 
                    width={28}
                    height={28}
                    className="h-7 w-7 object-contain rounded-md"
                  />
                  <span className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-orange-600 to-amber-500 bg-clip-text text-transparent">
                    Eu Quero
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => setIsMenuOpen(false)}
                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                  aria-label="Close menu"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Navigation Links */}
              <nav className="mt-8 flex flex-col gap-5 text-base font-semibold text-slate-700">
                <a 
                  href="#features" 
                  onClick={() => setIsMenuOpen(false)}
                  className="hover:text-orange-600 transition-colors py-1"
                >
                  {t.nav.features}
                </a>
                <a 
                  href="#tiktok" 
                  onClick={() => setIsMenuOpen(false)}
                  className="hover:text-orange-600 transition-colors py-1"
                >
                  {t.nav.integration}
                </a>
                <a 
                  href="#how-it-works" 
                  onClick={() => setIsMenuOpen(false)}
                  className="hover:text-orange-600 transition-colors py-1"
                >
                  {t.nav.howItWorks}
                </a>
              </nav>
            </div>

            {/* Bottom Actions */}
            <div className="border-t border-slate-100 pt-6 mt-auto">
              <Link
                href="/settings/platforms"
                onClick={() => setIsMenuOpen(false)}
                className="flex w-full items-center justify-center rounded-xl bg-orange-600 py-3 text-center text-sm font-bold text-white shadow-xs hover:bg-orange-500 transition-colors"
              >
                {t.nav.enter}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* HERO SECTION */}
      <section className="relative overflow-hidden py-20 lg:py-32 bg-white">
        {/* Glow Effects */}
        <div className="absolute top-0 left-1/4 -z-10 h-72 w-72 rounded-full bg-orange-200/40 blur-3xl" />
        <div className="absolute top-1/3 right-1/4 -z-10 h-72 w-72 rounded-full bg-amber-200/30 blur-3xl" />

        <div className="mx-auto max-w-7xl px-6 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-55 px-3 py-1 text-xs font-semibold text-orange-700 mb-6">
            <Sparkles className="h-3.5 w-3.5 text-orange-655" />
            <span>{t.hero.tag}</span>
          </div>

          <h1 className="mx-auto max-w-4xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl leading-tight">
            {t.hero.title}
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600 leading-relaxed">
            {t.hero.subtitle}
          </p>

          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              href="/settings/platforms"
              className="group flex items-center gap-2 rounded-xl bg-orange-600 px-6 py-3.5 text-base font-semibold text-white shadow-md hover:bg-orange-500 hover:shadow-lg transition-all"
            >
              <span>{t.hero.ctaPrimary}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <a
              href="#features"
              className="rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-base font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
            >
              {t.hero.ctaSecondary}
            </a>
          </div>
        </div>
      </section>

      {/* SOCIAL MEDIA PILLS */}
      <section className="border-y border-slate-100 bg-slate-50/50 py-8">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16 opacity-75">
            <div className="flex items-center gap-2 text-slate-500 font-semibold">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 text-pink-600">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
              </svg>
              <span>Instagram Reels</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 font-semibold">
              {/* TikTok Custom Pill */}
              <svg className="h-5 w-5 text-black" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
              </svg>
              <span>TikTok Content</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 font-semibold">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 text-blue-600">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Facebook Pages</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 font-semibold">
              <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5 text-emerald-600">
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" />
              </svg>
              <span>WhatsApp Groups</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 font-semibold">
              <svg className="h-5 w-5 text-sky-500" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-1-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.2-.08-.06-.19-.04-.27-.02-.12.02-1.96 1.25-5.54 3.69-.52.36-1 .53-1.42.52-.47-.01-1.37-.26-2.03-.48-.82-.27-1.47-.42-1.42-.88.03-.24.35-.49.97-.74 3.82-1.66 6.37-2.76 7.63-3.29 3.63-1.52 4.38-1.79 4.88-1.8.11 0 .35.03.5.15.13.1.17.24.18.35.01.07.02.21 0 .28z"/>
              </svg>
              <span>Telegram Channels</span>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section id="features" className="py-20 lg:py-32 bg-slate-50">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-3xl text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {t.features.title}
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              {t.features.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {t.features.items.map((item, idx) => {
              const Icon = item.icon
              return (
                <div key={idx} className="group relative rounded-2xl border border-slate-200 bg-white p-8 shadow-sm hover:border-orange-200 hover:shadow-md transition-all duration-300">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600 mb-6 group-hover:bg-orange-600 group-hover:text-white transition-colors duration-300">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-3">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* TIKTOK INTEGRATION SECTION */}
      <section id="tiktok" className="py-20 lg:py-32 bg-white relative">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-2 items-center">
            {/* Left Col - Graphic */}
            <div className="relative rounded-2xl border border-slate-200 bg-slate-50 p-8 md:p-12 shadow-sm overflow-hidden">
              <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-slate-200/50 blur-2xl" />
              
              {/* Fake Dashboard View */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-3">
                    {/* Fake TikTok icon */}
                    <div className="h-9 w-9 rounded-full bg-black flex items-center justify-center text-white font-bold text-sm">
                      d
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-900">TikTok Integration</div>
                      <div className="text-xs text-slate-500">Connected via Login Kit</div>
                    </div>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">
                    Active / Ativo
                  </span>
                </div>

                <div className="space-y-3 pt-2">
                  <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-xs font-semibold text-slate-700 mb-1">Content Posting API Scope</div>
                    <div className="text-xs text-slate-500 leading-normal">
                      Granted scope: <code>video.upload</code> &amp; <code>video.publish</code>.
                    </div>
                  </div>
                  
                  <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-xs font-semibold text-slate-700 mb-1">Scheduled Queue</div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-slate-500">achadinho_fone_viral.mp4</span>
                      <span className="text-xs font-bold text-orange-600">Today at 18:00</span>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-4">
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    <span>Official secure endpoint</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Col - Info */}
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700 mb-6">
                <span>{t.tiktokSection.badge}</span>
              </div>
              
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl mb-6">
                {t.tiktokSection.title}
              </h2>
              
              <div className="space-y-4 text-base text-slate-600 leading-relaxed">
                <p>{t.tiktokSection.desc1}</p>
                <p>{t.tiktokSection.desc2}</p>
              </div>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  t.tiktokSection.keypoint1,
                  t.tiktokSection.keypoint2,
                  t.tiktokSection.keypoint3,
                  t.tiktokSection.keypoint4
                ].map((ptText, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <span className="text-sm font-semibold text-slate-700">{ptText}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-20 lg:py-32 bg-slate-50">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mx-auto max-w-3xl text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {t.howItWorks.title}
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              {t.howItWorks.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-12 lg:grid-cols-3 relative">
            {t.howItWorks.steps.map((step, idx) => (
              <div key={idx} className="relative flex flex-col bg-white border border-slate-200 p-8 rounded-2xl shadow-sm">
                <div className="text-5xl font-extrabold text-orange-100 mb-6">{step.step}</div>
                <h3 className="text-lg font-bold text-slate-900 mb-3">{step.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA SECTION */}
      <section className="py-20 bg-orange-600 text-white text-center relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -z-10 h-96 w-96 rounded-full bg-orange-500 blur-3xl opacity-50" />
        
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.cta.title}</h2>
          <p className="mx-auto mt-6 max-w-xl text-lg text-orange-100 leading-relaxed">
            {t.cta.subtitle}
          </p>
          <div className="mt-10">
            <Link
              href="/settings/platforms"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-base font-semibold text-orange-600 shadow-md hover:bg-orange-50 transition-colors"
            >
              <span>{t.cta.button}</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-xs text-slate-500">
            {t.footer.rights}
          </p>
          
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-slate-500">
            <Link href="/privacy" className="hover:text-orange-600 transition-colors">
              {t.footer.privacy}
            </Link>
            <Link href="/terms" className="hover:text-orange-600 transition-colors">
              {t.footer.terms}
            </Link>
            <Link href="/data-deletion" className="hover:text-orange-600 transition-colors">
              {t.footer.deletion}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
