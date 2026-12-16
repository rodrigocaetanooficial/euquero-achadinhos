# Eu Quero Achadinhos

Aplicação web para **publicar automaticamente ofertas da Shopee em várias redes sociais**, com curadoria de produtos por IA, fila de publicações, links curtos próprios e painel administrativo.

> **Snapshot arquivado.** Este repositório é uma cópia do código do app. O serviço foi desativado; o código fica publicado como referência.

---

## O que o app faz

Em linguagem simples: você manda o link de uma oferta da Shopee e o app cuida do resto — busca as fotos e informações do produto na Shopee, decide o que vale a pena publicar, monta o vídeo (overlay da oferta, música de fundo opcional, conversão para a proporção de cada rede), escreve a legenda, agenda e publica.

Fluxo principal:

1. **Entrada da oferta** — um produto/link da Shopee entra no sistema.
2. **Curadoria** — o produto é analisado e pontuado com apoio de LLM (título, categoria, preço, qualidade da oferta) e aprovado ou descartado.
3. **Montagem**:
   - pega as fotos e o vídeo do produto na própria página da Shopee;
   - monta um vídeo vertical com as imagens, aplicando um overlay (a arte da oferta por cima do vídeo);
   - permite colocar música de fundo, escolhida na biblioteca de músicas;
   - converte o vídeo para outras proporções (vertical 9:16 do TikTok/Shorts/Reels, quadrado 1:1, horizontal 16:9...) conforme a rede de destino;
   - gera o texto da publicação.
4. **Fila** — o item aprovado entra numa fila com horário planejado.
5. **Publicação** — um consumidor tira o item da fila e publica em cada plataforma conectada, respeitando travas de segurança (anti-duplicação e intervalo mínimo entre publicações).
6. **Métricas** — o link é encurtado no próprio domínio, os cliques são registrados e aparecem no painel.

## Recursos

### Publicação
- Instagram, TikTok, YouTube Shorts, Facebook, Pinterest, Telegram e WhatsApp (envio para grupo via Evolution API).
- Conexão via OAuth da Meta (Instagram/Facebook) e do TikTok.
- Comentários automáticos no Facebook: quando alguém comenta "quero", o app responde por DM com o link do produto.
- Travas de segurança: anti-duplicação de publicação, intervalo mínimo entre publicações automáticas e planejamento de rodadas.

### Curadoria e conteúdo
- Pontuação e filtro de produtos com LLM.
- Geração/ajuste dos textos de publicação.
- Escolha de provedor e modelo de LLM pelo painel.

### Mídia
- Upload e armazenamento de imagens e vídeos.
- Processamento de vídeo com ffmpeg: montagem a partir das fotos do produto, corte, geração do vídeo vertical, aplicação de overlay, música de fundo e conversão entre proporções (9:16, 1:1, 16:9...).
- Biblioteca de músicas.
- Estúdio de mídia no painel (vídeo + overlay + música), com prévia.

### Links e análise
- Links curtos no próprio domínio (`https://example.com/<codigo>`) que redirecionam para a oferta.
- Registro de cliques e conversões.
- Dashboard de analytics: publicações, execuções e cliques por dia.

### Administração
- Multiusuário com papéis (`admin`/`user`) e API key por usuário.
- Painel de plataformas com tokens e diagnóstico de conexão.
- Configurações de automação, webhooks, LLM e integrações.
- Página de diagnóstico.
- Interface em português e inglês.
- Páginas de privacidade, termos e exclusão de dados (exigidas pela Meta para apps do Facebook/Instagram).

### Integração com pipeline externo ("Hermes")
Endpoints internos autenticados por API key, para um pipeline externo gerar a fila e disparar publicações:

| Endpoint | Função |
|---|---|
| `POST /api/hermes/consume` | consome/publica um item da fila |
| `GET /api/hermes/queue` | estado da fila |
| `GET /api/hermes/status` | status do pipeline |
| `/api/hermes/config` | configuração |
| `/api/hermes/test` | teste de conexão |

Os scripts de apoio ficam em `ops/hermes/` (consumidor da fila) e `video-proxy/` (geração diária da fila e curadoria, em Python).

## Publicação automática depende de aprovação das plataformas

Publicar automaticamente em uma rede social não depende só do código: cada plataforma precisa **aprovar o app** e liberar as permissões da sua API. Exemplos:

- **TikTok** — a API de publicação (Content Posting API) exige o app auditado/aprovado pelo TikTok. Sem aprovação, o app só consegue postar de forma restrita (conta de teste ou rascunho/privado).
- **Meta (Instagram/Facebook)** — as permissões de publicação passam pelo App Review da Meta, e o app precisa estar em modo Live para publicar em contas reais.
- **YouTube** — upload via API exige OAuth; apps não verificados têm limites de uso e restrições de acesso.
- **Pinterest** — o acesso à API também é concedido após análise do app.

Enquanto a aprovação de uma rede não sai, o app continua funcionando para o resto (curadoria, montagem do vídeo, fila, links e painel), mas **não publica em público** naquela rede. É preciso criar o app no painel de desenvolvedor de cada plataforma, configurar as credenciais e, muitas vezes, passar pela revisão dela.

## Tecnologias

- Next.js 15 (App Router, `output: standalone`)
- React 19 + TypeScript
- Tailwind CSS 4 + shadcn/base-ui + lucide-react
- Prisma 5 + SQLite (adapter libsql)
- NextAuth 5 (beta) + bcryptjs
- Zod, sharp, ffmpeg
- Jest (testes), Playwright
- PM2 + nginx no servidor

## Requisitos

- Node.js 20+
- npm
- ffmpeg (processamento de vídeo)
- SQLite (embutido, via libsql)

## Instalação local

```bash
git clone https://github.com/rodrigocaetanooficial/euquero-achadinhos.git
cd euquero-achadinhos
npm install
cp .env.example .env
# edite o .env (veja a seção abaixo)
npx prisma generate
npx prisma db push
npm run dev
```

O app sobe em `http://localhost:3003` (porta definida por `PORT` no `.env`).

Para criar o usuário administrador inicial:

```bash
node prisma/seed.mjs
```

O script imprime o usuário admin e a senha gerada — guarde-a. A senha e a API key do admin são geradas aleatoriamente (ou vêm de `ADMIN_PASSWORD` / `ADMIN_API_KEY`), nunca fixas no código.

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `DATABASE_URL` | Caminho do banco SQLite, ex.: `file:./prisma/prod.db` |
| `AUTH_SECRET` | Segredo do NextAuth. Gere com `openssl rand -hex 32` |
| `NEXT_PUBLIC_APP_URL` | URL pública do app (links curtos e callbacks OAuth) |
| `AUTH_URL` | URL usada pelo NextAuth (normalmente a mesma acima) |
| `AUTH_TRUST_HOST` | `true` quando atrás de proxy/nginx |
| `MEDIA_STORAGE_PATH` | Pasta onde ficam imagens/vídeos enviados |
| `FFMPEG_PATH` | Caminho do binário do ffmpeg |
| `META_APP_ID` / `META_APP_SECRET` | App da Meta usado no OAuth do Instagram/Facebook |
| `FACEBOOK_APP_SECRET` | Opcional: App Secret separado para o callback de exclusão de dados |
| `NODE_ENV`, `PORT`, `HOSTNAME` | Runtime do Next.js |

Tokens das plataformas (Shopee, TikTok, WhatsApp etc.) e chaves de LLM são cadastrados pelo painel e ficam no banco de dados, não no `.env`.

## Banco de dados

```bash
npx prisma generate   # gera o client
npx prisma db push    # aplica o schema
node prisma/seed.mjs  # cria admin + dados de exemplo
```

O banco fica em `prisma/prod.db` (ou onde `DATABASE_URL` apontar) e não é versionado.

## Rodando em produção

```bash
npm run build
npm start            # ou via PM2
```

O `ecosystem.config.js` traz a configuração do PM2. O `setup.sh` automatiza a instalação num servidor Linux (dependências, build, banco e PM2), e `nginx-exemplo.conf` é um exemplo de vhost do nginx.

## Integrações e callbacks

### WhatsApp via Evolution API

O envio no WhatsApp não usa a API oficial da Meta: o app integra com uma instância do **Evolution API** (WhatsApp não oficial, normalmente rodando em Docker com Postgres/Redis e um número conectado por QR code).

- A publicação envia **imagem ou vídeo + legenda** para um **grupo** do WhatsApp (`POST {url}/message/sendMedia/{instancia}`), autenticada por header `apikey`.
- No painel (Configurações → Plataformas → WhatsApp) se cadastra: **URL da Evolution API**, **API Key**, **ID do Grupo** e **Phone Number ID**.
- O teste de conexão consulta `/instance/connectionState/{instancia}`.
- Detalhe de deploy: como a Evolution costuma rodar em Docker, o vídeo é servido por URL (`/api/media/serve`) em vez de base64 — o `127.0.0.1` do container não alcança o host.

### Meta / TikTok

- Meta/Instagram: `POST /api/instagram/connect` (OAuth) e `POST /api/data-deletion/callback` (exclusão de dados, exigida pela Meta).
- TikTok: `/api/auth/tiktok/login` e `/api/auth/tiktok/callback`.
- Os callbacks exigem uma URL pública **HTTPS** cadastrada no painel da Meta/TikTok.

## Testes

```bash
npm test       # Jest
npm run lint   # ESLint
```

## Estrutura

```
src/
  app/        # páginas do painel e rotas de API (App Router)
  components/ # componentes de UI
  lib/        # regras de negócio (fila, links, trava de publicação, LLM, mídia...)
  platforms/  # integrações com cada rede social
prisma/       # schema, seeds e scripts de manutenção do banco
video-proxy/  # pipeline de curadoria/geração em Python
ops/hermes/   # scripts do consumidor da fila
docs/         # documentação e registros de incidentes
```

## Licença

Distribuído sob a licença **MIT** (ver `LICENSE`): qualquer pessoa pode usar, copiar, modificar e redistribuir, desde que mantenha o aviso de copyright.
