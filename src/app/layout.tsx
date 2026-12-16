import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { SessionProvider } from "next-auth/react"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DynamicFavicon } from "@/components/dynamic-favicon"
import { ThemeProvider } from "@/components/theme-provider"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Eu Quero Achadinhos",
  description: "Achou, economizou, comprou! Publique produtos em múltiplas plataformas",
  // O app tem traducao propria (PT em Configuracoes > General). Sem isto, um
  // navegador em portugues abrindo a pagina declarada em ingles oferece
  // traducao automatica e injeta a barra do Google Translate por cima da UI.
  other: { google: "notranslate" },
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon-64x64.png", sizes: "64x64", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/favicon-128x128.png", sizes: "128x128", type: "image/png" },
      { url: "/favicon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon-256x256.png", sizes: "256x256", type: "image/png" },
      { url: "/favicon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon-32x32.png",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // Idioma padrao do app e ingles; o use-language ajusta este atributo
    // quando o usuario escolhe portugues. Declarar pt-BR com conteudo em
    // ingles faz o navegador oferecer traducao automatica.
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <SessionProvider basePath="/api/auth">
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <TooltipProvider>
              {children}
            </TooltipProvider>
          </ThemeProvider>
        </SessionProvider>
        <DynamicFavicon />
        <Toaster richColors position="top-right" />
      </body>
    </html>
  )
}
