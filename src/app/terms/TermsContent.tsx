"use client"

import { useState } from "react"
import Link from "next/link"

export default function TermsContent() {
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
            <h1 className="text-3xl font-bold mb-2">Eu Quero Achadinhos Terms of Service</h1>
            <p className="text-sm text-muted-foreground mb-8">Last updated: June 02, 2026</p>

            <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">1. Acceptance of Terms</h2>
                <p>By accessing or using the Eu Quero Achadinhos platform, you confirm that you have read, understood, and agree to be bound by these Terms of Use. If you do not agree to any part of these terms, do not use the platform.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">2. Definitions</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Platform:</strong> The website and automation system Eu Quero Achadinhos, accessible at https://example.com.</li>
                  <li><strong>User:</strong> Any individual or entity registering and using the platform.</li>
                  <li><strong>Content:</strong> Text, images, videos, links, and other materials submitted by the user for publication.</li>
                  <li><strong>Social Platforms:</strong> Third-party social networks and messaging apps (such as TikTok, Instagram, Pinterest, Telegram, YouTube) where content is published.</li>
                  <li><strong>Affiliate Link:</strong> A shortened URL redirecting to Shopee products.</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">3. Registration and Account</h2>
                <p>To use the platform, you must: provide accurate information, maintain the confidentiality of your credentials, be at least 18 years old, and not share your account with third parties. You are solely responsible for all activities conducted under your account.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">4. Services Offered</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Automated publishing of content (Shopee products) across multiple social platforms simultaneously.</li>
                  <li>Automatic generation of shortened and trackable Shopee affiliate links.</li>
                  <li>Analytical dashboard with metrics for clicks, publications, and performance.</li>
                  <li>Automated reply system for Instagram comments based on configurable triggers (e.g., "eu quero").</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">5. User Obligations</h2>
                <p>By using the platform, you agree: not to upload illegal or offensive content; not to use the service for spam or phishing; not to bypass security features; to comply with privacy laws (GDPR/LGPD); and to strictly comply with the Terms of Service and Community Guidelines of each social platform where your content is published (including TikTok's Developer Terms and Meta's policies).</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">6. Intellectual Property</h2>
                <p>All content you upload remains your property. By publishing through our platform, you grant us a limited license to store, process, and transmit the content to the APIs of your selected social platforms. The software, design, and brand of Eu Quero Achadinhos are our exclusive property.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">7. Affiliate Links</h2>
                <p>The platform automatically generates shortened affiliate links for Shopee products. By publishing content, you authorize the creation of these trackable links and the collection of anonymized click statistics for analytics.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">8. Integration with TikTok and Third-Party APIs</h2>
                <p>Our platform uses official API integrations (such as the TikTok Content Posting API) to publish videos on your behalf. You must hold all necessary rights and permissions for any video or music content you post using our service. You agree not to post content that violates copyright laws or TikTok's Community Guidelines. Any account violation reported by TikTok or other platforms may result in immediate suspension or termination of your access to our platform.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">9. Service Availability and Support</h2>
                <p>The platform is provided "as is" and "as available". We use commercially reasonable efforts to maintain operational uptime but are not responsible for service outages due to scheduled maintenance, third-party API issues, or force majeure events.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">10. Limitation of Liability</h2>
                <p>In no event shall Eu Quero Achadinhos be liable for any indirect, incidental, or consequential damages arising out of your use of the platform. Our maximum liability is capped at the amount paid by you for the services during the 12 months preceding the event.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">11. Account Cancellation and Data Deletion</h2>
                <p>You can cancel your account at any time through our Data Deletion page or by sending an email to support@example.com. Connected OAuth tokens will be revoked and deleted within 24 hours, and personal data will be completely removed within 30 days.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">12. General Provisions</h2>
                <p>Governing Law: Brazilian legislation. Jurisdiction: Courts of Governador Valadares – MG, Brazil. We reserve the right to modify these Terms, notifying users 15 days in advance of significant updates.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">13. Contact Info</h2>
                <p>Email: suporte@example.com | Privacy inquiries: privacidade@example.com</p>
              </div>
            </section>
          </div>
        ) : (
          // PORTUGUESE VERSION
          <div>
            <h1 className="text-3xl font-bold mb-2">Eu Quero Achadinhos Termos de Serviço</h1>
            <p className="text-sm text-muted-foreground mb-8">Última atualização: 02 de junho de 2026</p>

            <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">1. Aceitação dos termos</h2>
                <p>Ao acessar ou utilizar a plataforma Eu Quero Achadinhos, você confirma que leu, entendeu e concorda em se vincular a estes Termos de Uso. Se não concordar com qualquer parte destes termos, não utilize a plataforma.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">2. Definições</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li><strong>Plataforma:</strong> site e sistema de automação Eu Quero Achadinhos, acessível em https://example.com.</li>
                  <li><strong>Usuário:</strong> pessoa física ou jurídica que se cadastra e utiliza a plataforma.</li>
                  <li><strong>Conteúdo:</strong> textos, imagens, vídeos, links e demais materiais enviados pelo usuário para publicação.</li>
                  <li><strong>Plataformas:</strong> redes sociais e aplicativos de mensageria onde o conteúdo é publicado (incluindo TikTok, Instagram, Pinterest, Telegram e YouTube).</li>
                  <li><strong>Link de afiliado:</strong> URL encurtada que redireciona para produtos Shopee.</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">3. Cadastro e conta</h2>
                <p>Para utilizar a plataforma, você deve: fornecer informações precisas, manter a confidencialidade de suas credenciais, ser maior de 18 anos e não compartilhar sua conta com terceiros. Você é integralmente responsável por todas as atividades realizadas em sua conta.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">4. Serviços oferecidos</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Publicação automatizada de conteúdo (produtos Shopee) em múltiplas plataformas simultaneamente.</li>
                  <li>Geração de links de afiliado encurtados e rastreáveis.</li>
                  <li>Dashboard analítico com métricas de cliques, publicações e performance.</li>
                  <li>Resposta automática a comentários no Instagram com gatilhos configuráveis (ex.: "eu quero").</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">5. Obrigações do usuário</h2>
                <p>Ao utilizar a plataforma, você concorda em: não enviar conteúdo ilegal ou ofensivo, não utilizar para spam ou phishing, não burlar sistemas de segurança, cumprir a LGPD e o Marco Civil da Internet, e cumprir os termos de uso e diretrizes da comunidade de cada plataforma onde o conteúdo for publicado (especialmente os Termos de Desenvolvedores do TikTok e as políticas da Meta).</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">6. Propriedade intelectual</h2>
                <p>Todo o conteúdo que você envia permanece de sua propriedade. Ao publicar através da plataforma, você nos concede uma licença limitada para armazenar, processar e transmitir o conteúdo às APIs das plataformas selecionadas. O software, design e marca da Eu Quero Achadinhos são de nossa propriedade exclusiva.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">7. Links de afiliado</h2>
                <p>A plataforma gera automaticamente links de afiliado encurtados para produtos Shopee. Ao publicar conteúdo, você autoriza a criação de links rastreáveis e o registro de dados anonimizados de cliques para fins analíticos.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">8. Integração com TikTok e APIs de Terceiros</h2>
                <p>Nossa plataforma faz uso de integrações de API oficiais (como a API de Publicação de Conteúdo do TikTok) para postar vídeos em seu nome. Você deve deter todos os direitos e autorizações sobre os vídeos e trilhas sonoras publicados. Você se compromete a não publicar conteúdo que inflija direitos autorais ou as Diretrizes da Comunidade do TikTok. Qualquer violação relatada pelas plataformas integradas poderá resultar em suspensão ou encerramento imediato do seu acesso.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">9. Disponibilidade e suporte</h2>
                <p>A plataforma é fornecida "no estado em que se encontra". Empregamos esforços comercialmente razoáveis para manter o serviço operacional, mas não nos responsabilizamos por indisponibilidade decorrente de manutenção programada, falhas de APIs de terceiros ou casos fortuitos.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">10. Limitação de responsabilidade</h2>
                <p>Em nenhuma hipótese a Eu Quero Achadinhos será responsável por danos indiretos, incidentais ou consequenciais decorrentes do uso da plataforma. Nossa responsabilidade máxima é limitada ao valor pago pelos serviços nos 12 meses anteriores ao evento.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">11. Cancelamento e exclusão</h2>
                <p>Você pode cancelar sua conta a qualquer momento através da página de Exclusão de Dados ou enviando e-mail para suporte@example.com. Tokens OAuth são revogados em até 24 horas e dados pessoais são eliminados em até 30 dias.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">12. Disposições gerais</h2>
                <p>Lei aplicável: legislação brasileira. Foro: Comarca de Governador Valadares – MG. Podemos modificar estes Termos notificando os usuários com 15 dias de antecedência.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">13. Contato</h2>
                <p>E-mail: suporte@example.com | Privacidade: privacidade@example.com</p>
              </div>
            </section>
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
