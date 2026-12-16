"use client"

import { useState } from "react"
import Link from "next/link"

export default function DataDeletionContent() {
  const [lang, setLang] = useState<'en' | 'pt'>('en')

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-6 py-12">
        <div className="flex justify-between items-center mb-8">
          <Link href="/" className="text-sm text-primary hover:underline">
            {lang === 'en' ? '← Back to home' : '← Voltar ao início'}
          </Link>
          <button
            onClick={() => setLang(lang === 'en' ? 'pt' : 'en')}
            className="text-xs bg-muted hover:bg-muted/80 text-foreground px-3 py-1.5 rounded-lg border font-medium transition-colors cursor-pointer"
          >
            {lang === 'en' ? '🇧🇷 Mudar para Português (PT-BR)' : '🇺🇸 Switch to English (EN)'}
          </button>
        </div>

        {lang === 'en' ? (
          // ENGLISH VERSION
          <div>
            <h1 className="text-3xl font-bold mb-8">Data Deletion Request</h1>
            <p className="text-muted-foreground mb-6">
              Request the permanent deletion of your personal data from the Eu Quero Achadinhos platform.
            </p>

            <div className="bg-muted/30 rounded-xl p-6 mb-8">
              <h2 className="font-semibold mb-3">How it works</h2>
              <ol className="list-decimal pl-5 space-y-2 text-sm text-muted-foreground">
                <li>Enter the email address associated with your account.</li>
                <li>We will send a confirmation code to this email.</li>
                <li>Once confirmed, your personal data and connected social credentials will be permanently deleted within 30 days, in accordance with our Privacy Policy.</li>
              </ol>
            </div>

            <div className="bg-white border rounded-xl p-6 max-w-md">
              <label className="block text-sm font-semibold mb-2">Account Email</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="you@example.com"
                  className="flex-1 h-10 px-3 rounded-lg border bg-background text-sm"
                />
                <button className="h-10 px-6 rounded-lg bg-primary text-primary-foreground text-sm font-semibold cursor-pointer">
                  Request Deletion
                </button>
              </div>
            </div>

            <div className="mt-8 p-4 bg-muted/20 rounded-lg text-sm text-muted-foreground">
              <p>
                Need help? Write to <strong>privacidade@example.com</strong> or consult our Privacy Policy.
              </p>
            </div>
          </div>
        ) : (
          // PORTUGUESE VERSION
          <div>
            <h1 className="text-3xl font-bold mb-8">Exclusão de Dados</h1>
            <p className="text-muted-foreground mb-6">
              Solicite a exclusão de seus dados pessoais da plataforma Eu Quero Achadinhos.
            </p>

            <div className="bg-muted/30 rounded-xl p-6 mb-8">
              <h2 className="font-semibold mb-3">Como funciona</h2>
              <ol className="list-decimal pl-5 space-y-2 text-sm text-muted-foreground">
                <li>Informe o e-mail associado à sua conta.</li>
                <li>Enviaremos um código de confirmação para este e-mail.</li>
                <li>Após a confirmação, seus dados pessoais e credenciais de redes sociais conectadas serão eliminados em até 30 dias, conforme nossa Política de Privacidade.</li>
              </ol>
            </div>

            <div className="bg-white border rounded-xl p-6 max-w-md">
              <label className="block text-sm font-semibold mb-2">E-mail da conta</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="seu@email.com"
                  className="flex-1 h-10 px-3 rounded-lg border bg-background text-sm"
                />
                <button className="h-10 px-6 rounded-lg bg-primary text-primary-foreground text-sm font-semibold cursor-pointer">
                  Solicitar exclusão
                </button>
              </div>
            </div>

            <div className="mt-8 p-4 bg-muted/20 rounded-lg text-sm text-muted-foreground">
              <p>
                Precisa de ajuda? Escreva para <strong>privacidade@example.com</strong> ou consulte nossa Política de Privacidade.
              </p>
            </div>
          </div>
        )}

        <div className="mt-12 pt-8 border-t text-sm text-muted-foreground space-x-4">
          <Link href="/privacy" className="hover:underline">
            {lang === 'en' ? 'Privacy' : 'Privacidade'}
          </Link>
          <Link href="/terms" className="hover:underline">
            {lang === 'en' ? 'Terms' : 'Termos'}
          </Link>
          <Link href="/data-deletion" className="hover:underline">
            {lang === 'en' ? 'Data Deletion' : 'Exclusão de Dados'}
          </Link>
        </div>
        <p className="text-xs text-muted-foreground mt-4">
          {lang === 'en'
            ? '© 2026 Eu Quero Achadinhos. All rights reserved.'
            : '© 2026 Eu Quero Achadinhos. Todos os direitos reservados.'}
        </p>
      </div>
    </div>
  )
}
