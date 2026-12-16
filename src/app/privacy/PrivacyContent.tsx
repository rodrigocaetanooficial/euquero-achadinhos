"use client"

import { useState } from "react"
import Link from "next/link"

export default function PrivacyContent() {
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
            <h1 className="text-3xl font-bold mb-2">Eu Quero Achadinhos Privacy Policy</h1>
            <p className="text-sm text-muted-foreground mb-8">Last updated: June 02, 2026 · Immediate effect</p>

            <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">1. Who We Are (Data Controller)</h2>
                <p>Eu Quero Achadinhos ("platform", "we", "us", or "our") is an automated publishing service operated by an individual/sole proprietor under the responsibility of Rodrigo Caetano, located in Governador Valadares – MG, Brazil. We are the data controller of the personal data described in this Policy in accordance with applicable data protection regulations.</p>
                <p className="mt-2">For matters related to this Policy, privacy, or your data rights, please contact us at <strong>privacidade@example.com</strong>.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">2. Personal Data We Collect</h2>
                <p>We collect only the personal data strictly necessary to operate the service:</p>
                <ul className="list-disc pl-5 mt-1 space-y-1">
                  <li><strong>OAuth Credentials:</strong> Access tokens (encrypted at rest) issued by Meta (Facebook/Instagram), Pinterest, Telegram, YouTube, and TikTok when you connect your accounts.</li>
                  <li><strong>Submitted Content:</strong> Shopee product URLs, product names, descriptions, hashtags, images, and videos that you upload or input for publishing.</li>
                  <li><strong>Execution Logs:</strong> Date/time, target platforms, status (success/error), and post IDs returned by the platform APIs.</li>
                  <li><strong>Click Analytics:</strong> IP address (hashed using SHA-256), User-Agent, country, device type, referrer, and date/time of each click on your generated affiliate links.</li>
                  <li><strong>Instagram Interaction Data:</strong> Public profile ID, comments received on posts published via the platform, and automatic replies sent by the system.</li>
                  <li><strong>Session Cookies:</strong> A single secure HttpOnly cookie (session_token) to keep you authenticated, with a maximum duration of 30 days.</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">3. How We Collect Data</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Directly from you when you fill out forms, submit products, or connect your social media accounts.</li>
                  <li>Automatically when we receive webhooks from Meta (Instagram Graph API) regarding comments on posts published through our platform.</li>
                  <li>From third parties, when platform APIs return metadata about your publications (only after your explicit authorization via OAuth).</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">4. Purposes of Use</h2>
                <p>We process your personal data exclusively to:</p>
                <ul className="list-disc pl-5 mt-1 space-y-1">
                  <li>Automatically publish content to your connected platforms at your request.</li>
                  <li>Generate and track shortened Shopee affiliate links and produce analytical performance reports.</li>
                  <li>Automatically reply to comments matching configured triggers (e.g., "eu quero") on Instagram posts.</li>
                  <li>Detect and prevent abuse, fraud, or unauthorized use of the service.</li>
                  <li>Comply with legal obligations and respond to requests from competent public authorities.</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">5. Sharing with Third Parties</h2>
                <p>We do not sell or rent your personal data to third parties. We share data strictly necessary with service providers under confidentiality agreements: Meta Platforms, Inc., Pinterest, Inc., Telegram Messenger, YouTube (Google), TikTok (ByteDance), Cloudflare, Inc., and Hostinger.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">6. TikTok API Integration & Data Revocation</h2>
                <p>Our platform integrates with TikTok APIs (such as the Login Kit and Content Posting API) to allow you to log in and post video content directly to your TikTok profile. By using these features, we access your basic public profile details (username, display name, and avatar) and obtain authorization tokens to publish videos on your behalf.</p>
                <p className="mt-2">We store your access tokens encrypted at rest and do not share them with unauthorized parties. You can disconnect your TikTok account from our platform dashboard at any time, which deletes your stored credentials. Additionally, you may fully revoke our access to your TikTok account by visiting your TikTok application settings: <strong>Settings and Privacy &gt; Security and login &gt; Manage app access</strong>.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">7. Legal Basis for Processing</h2>
                <p>We process data based on the following legal bases: performance of a contract, legitimate interest, consent, and compliance with legal obligations.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">8. Cookies</h2>
                <p>We only use strictly necessary session cookies. We do not use advertising tracking cookies, remarketing pixels, or device fingerprinting for advertisement purposes.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">9. Your Rights</h2>
                <p>You have the right to confirm the existence of processing, access your data, correct incomplete or inaccurate data, request anonymization or deletion of your personal data, and revoke your consent. To exercise these rights, email us at <strong>privacidade@example.com</strong>. We will respond within 15 days.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">10. Data Retention</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>OAuth Tokens: Retained while the account is connected; revoked and deleted within 24 hours of disconnection.</li>
                  <li>Execution Logs: 12 months.</li>
                  <li>Affiliate Link Clicks: 24 months.</li>
                  <li>User Account: Until deletion request is submitted or after 24 months of total inactivity.</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">11. Information Security</h2>
                <p>We adopt technical measures: HTTPS/TLS encryption, bcrypt hashing for passwords, encrypted OAuth tokens at rest, firewalls, mandatory authentication, and periodic dependency audits.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">12. International Transfer</h2>
                <p>Providers like Meta, Google, and Cloudflare may process data outside your home country. We ensure all standard contractual clauses and data transfer requirements are met.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">13. Data Protection Officer (DPO)</h2>
                <p>Contact: <strong>dpo@example.com</strong></p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">14. Changes to This Policy</h2>
                <p>Significant changes will be notified via our platform dashboard. The date of update reflects the latest version.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">15. Jurisdiction</h2>
                <p>This Policy is governed by local laws, with the exclusive jurisdiction of the Courts of Governador Valadares – MG, Brazil.</p>
              </div>
            </section>
          </div>
        ) : (
          // PORTUGUESE VERSION
          <div>
            <h1 className="text-3xl font-bold mb-2">Eu Quero Achadinhos Política de Privacidade</h1>
            <p className="text-sm text-muted-foreground mb-8">Última atualização: 02 de junho de 2026 · Vigência imediata</p>

            <section className="space-y-6 text-sm leading-relaxed text-muted-foreground">
              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">1. Quem somos (Controlador de dados)</h2>
                <p>A Eu Quero Achadinhos ("plataforma", "nós" ou "nosso") é um serviço de automação de publicação operado por pessoa física/empresário individual sob responsabilidade de Rodrigo Caetano, com sede em Governador Valadares – MG, Brasil. Somos a controladora dos dados pessoais descritos nesta Política, nos termos da Lei nº 13.709/2018 (LGPD).</p>
                <p className="mt-2">Para assuntos relacionados a esta Política, privacidade ou aos seus direitos como titular de dados, entre em contato pelo e-mail <strong>privacidade@example.com</strong>.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">2. Dados pessoais que coletamos</h2>
                <p>Coletamos apenas os dados estritamente necessários para operar o serviço:</p>
                <ul className="list-disc pl-5 mt-1 space-y-1">
                  <li><strong>Credenciais OAuth:</strong> tokens de acesso (criptografados em repouso) emitidos por Meta (Facebook/Instagram), Pinterest, Telegram, YouTube e TikTok quando você conecta suas contas.</li>
                  <li><strong>Conteúdo enviado:</strong> URLs de produtos da Shopee, nomes de produtos, descrições, hashtags, imagens e vídeos que você envia para publicação.</li>
                  <li><strong>Logs de execução:</strong> data/hora, plataformas-alvo, status (sucesso/erro) e IDs de post retornados pelas APIs das plataformas.</li>
                  <li><strong>Dados analíticos de cliques:</strong> endereço IP (hasheado com SHA-256), User-Agent, país, dispositivo, referenciador e data/hora de cada clique em link de afiliado.</li>
                  <li><strong>Dados de interação do Instagram:</strong> ID do perfil público, comentários recebidos em posts publicados pela plataforma e respostas enviadas automaticamente.</li>
                  <li><strong>Cookies de sessão:</strong> um único cookie HttpOnly (session_token) para manter você autenticado, com duração máxima de 30 dias.</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">3. Como coletamos</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Diretamente de você, ao preencher formulários, enviar produtos ou conectar contas de redes sociais.</li>
                  <li>Automaticamente, ao receber webhooks da Meta (Instagram Graph API) sobre novos comentários em posts publicados pela plataforma.</li>
                  <li>De terceiros, quando as APIs das plataformas nos retornam metadados sobre publicações (somente após sua autorização via OAuth).</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">4. Finalidades de uso</h2>
                <p>Tratamos seus dados pessoais exclusivamente para:</p>
                <ul className="list-disc pl-5 mt-1 space-y-1">
                  <li>Publicar conteúdo automaticamente nas plataformas conectadas a pedido seu.</li>
                  <li>Gerar e rastrear links de afiliado Shopee encurtados e produzir relatórios analíticos.</li>
                  <li>Responder automaticamente a comentários marcados com gatilhos (ex.: "eu quero") em posts do Instagram.</li>
                  <li>Detectar e prevenir abuso, fraude ou uso indevido do serviço.</li>
                  <li>Cumprir obrigações legais e responder a solicitações de autoridades competentes.</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">5. Compartilhamento com terceiros</h2>
                <p>Não vendemos nem alugamos seus dados pessoais a terceiros. Compartilhamos dados estritamente necessários com prestadores de serviço, sempre sob contratos de confidencialidade: Meta Platforms, Inc., Pinterest, Inc., Telegram Messenger, YouTube (Google), TikTok (ByteDance), Cloudflare, Inc. e Hostinger.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">6. Integração com a API do TikTok e Revogação de Acesso</h2>
                <p>Nossa plataforma se integra com as APIs do TikTok (como Login Kit e Content Posting API) para permitir que você faça login e publique conteúdo em vídeo diretamente em sua conta do TikTok. Para isso, acessamos detalhes básicos do seu perfil público (nome de usuário, nome de exibição e avatar) e obtemos tokens para publicar em seu nome.</p>
                <p className="mt-2">Armazenamos seus tokens de acesso criptografados em repouso e não os compartilhamos com terceiros não autorizados. Você pode desconectar sua conta do TikTok no painel de controle do aplicativo a qualquer momento, o que exclui suas credenciais. Além disso, você pode revogar totalmente nosso acesso por meio das configurações da sua própria conta do TikTok: <strong>Configurações e Privacidade &gt; Segurança e login &gt; Gerenciar acesso de aplicativos</strong>.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">7. Base legal para o tratamento</h2>
                <p>O tratamento se ampara nas hipóteses do art. 7º da LGPD: execução de contrato (art. 7º, V), legítimo interesse (art. 7º, IX), consentimento (art. 7º, I) e cumprimento de obrigação legal (art. 7º, II).</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">8. Cookies e tecnologias similares</h2>
                <p>Utilizamos cookies estritamente necessários para autenticação de sessão. Não utilizamos cookies de rastreamento publicitário, pixels de redes sociais para remarketing, nem tecnologias de fingerprinting para publicidade.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">9. Direitos do titular (art. 18 da LGPD)</h2>
                <p>Você tem o direito de: confirmar a existência de tratamento, acessar seus dados, corrigir dados incompletos, solicitar anonimização ou eliminação, portabilidade, revogar consentimento e apresentar reclamação à ANPD. Para exercer esses direitos, envie e-mail para <strong>privacidade@example.com</strong>. Responderemos em até 15 dias.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">10. Retenção de dados</h2>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Tokens OAuth: mantidos enquanto a conta estiver conectada; revogados em até 24h após desconexão.</li>
                  <li>Logs de execução: 12 meses.</li>
                  <li>Registros de cliques em links de afiliado: 24 meses.</li>
                  <li>Conta de usuário: até solicitação de exclusão ou 24 meses de inatividade.</li>
                </ul>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">11. Segurança da informação</h2>
                <p>Adotamos medidas técnicas: criptografia HTTPS/TLS, hash bcrypt para senhas, tokens OAuth criptografados, firewall, autenticação obrigatória e revisões periódicas de dependências.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">12. Transferência internacional</h2>
                <p>Prestadores como Meta, Google e Cloudflare podem processar dados fora do Brasil. Garantimos conformidade com o art. 33 da LGPD.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">13. Encarregado de dados (DPO)</h2>
                <p>Contato: <strong>dpo@example.com</strong></p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">14. Alterações nesta Política</h2>
                <p>Alterações relevantes serão notificadas no painel da plataforma. A data de atualização no topo reflete a versão mais recente.</p>
              </div>

              <div>
                <h2 className="text-base font-semibold text-foreground mb-2">15. Foro</h2>
                <p>Foro da Comarca de Governador Valadares – MG.</p>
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
