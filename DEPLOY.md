# Guia de Deploy - Shopee Publisher V3

## Pré-requisitos do Servidor

| Dependência | Versão | Comando de instalação |
|---|---|---|
| Node.js | 18+ | `curl -fsSL https://deb.nodesource.com/setup_18.x \| bash - && apt install -y nodejs` |
| ffmpeg | any | `apt install -y ffmpeg` |
| PM2 | any | `npm install -g pm2` |
| Git | any | `apt install -y git` |
| SQLite | (incluído via Prisma) | — |

**Opcional (HTTPS + domínio):**
| Dependência | Para quê |
|---|---|
| Cloudflare Tunnel | HTTPS sem precisar de certificado SSL manual |
| Nginx | Reverse proxy (se não usar Cloudflare Tunnel) |

---

## Estrutura de Diretórios

```
/opt/shopee-publisher-v3/     ← App Next.js
/opt/media/                   ← Mídia temporária (vídeos, imagens)
/opt/hermes/                  ← Hermes Agent (Docker)
```

---

## Passo a Passo

### 1. Clonar o repositório

```bash
cd /opt
git clone https://github.com/rodrigocaetanooficial/euquero-achadinhos.git
cd shopee-publisher-v3
```

### 2. Instalar dependências e buildar

```bash
npm install
npx prisma generate
npx next build
cp -r .next/static .next/standalone/.next/static
```

### 3. Criar diretório de mídia

```bash
mkdir -p /opt/media
```

### 4. Configurar o banco de dados

```bash
DATABASE_URL="file:/opt/shopee-publisher-v3/prisma/prod.db" npx prisma db push
```

Isso cria o SQLite e todas as tabelas automaticamente.

### 5. Configurar o PM2

Copie o `ecosystem.config.js` e ajuste as variáveis:

```bash
# Copiar o arquivo
cp ecosystem.config.js ecosystem.config.js.bak

# Editar com suas variáveis
nano ecosystem.config.js
```

**Variáveis obrigatórias para ajustar:**

| Variável | Onde | Descrição |
|---|---|---|
| `AUTH_SECRET` | ecosystem.config.js | Gere um novo: `openssl rand -hex 32` |
| `AUTH_URL` | ecosystem.config.js | Seu domínio (ex: `https://seu-dominio.com`) |
| `DATABASE_URL` | ecosystem.config.js | Caminho para o SQLite |
| `MEDIA_STORAGE_PATH` | ecosystem.config.js | `/opt/media` |
| `FFMPEG_PATH` | ecosystem.config.js | `/usr/bin/ffmpeg` |

### 6. Iniciar com PM2

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # segue as instruções para auto-start no boot
```

### 7. Criar primeira conta de usuário

```bash
# Acesse o app no navegador e crie sua conta
# Ou use a CLI:
node -e "
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

async function main() {
  const prisma = new PrismaClient();
  const hash = await bcrypt.hash('senha123', 10);
  const apiKey = 'sp-v3-' + crypto.randomBytes(24).toString('hex');
  
  await prisma.user.create({
    data: {
      username: 'admin',
      name: 'Admin',
      passwordHash: hash,
      role: 'admin',
      apiKey: apiKey,
    }
  });
  
  console.log('Usuário criado!');
  console.log('API Key:', apiKey);
  await prisma.\$disconnect();
}
main();
"
```

### 8. Configurar as credenciais das plataformas

Após login, vá em **Configurações → Plataformas** e configure:

| Plataforma | Credenciais necessárias |
|---|---|
| **Telegram** | Bot Token + Chat ID |
| **TikTok** | Access Token + Client Key + Client Secret + Open ID |
| **Pinterest** | Access Token + App ID + Board ID |
| **YouTube** | Client ID + Client Secret + Access Token + Refresh Token + Channel ID |
| **Instagram** | (via OAuth na interface) |
| **Facebook** | (via OAuth na interface) |

**Para obter credenciais do Shopee (para o Hermes):**

```bash
# App ID e Secret já estão no código (shopee.ts)
# Se quiser usar outro App, edite src/lib/shopee.ts
```

### 9. Configurar HTTPS (Cloudflare Tunnel)

```bash
# Instalar cloudflared
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o /usr/local/bin/cloudflared
chmod +x /usr/local/bin/cloudflared

# Autenticar
cloudflared tunnel login

# Criar túnel
cloudflared tunnel create shopee-publisher

# Configurar (substitua TUNNEL_ID e seu-dominio.com)
cat > /etc/cloudflared/config.yml << 'EOF'
tunnel: TUNNEL_ID
credentials-file: /root/.cloudflared/TUNNEL_ID.json

ingress:
  - hostname: seu-dominio.com
    service: http://localhost:3003
  - service: http_status:404
EOF

# Iniciar como serviço
cloudflared service install
systemctl start cloudflared
```

### 10. (Opcional) Hermes Agent

O Hermes é um agente Docker que faz busca automática de produtos na Shopee e publica diariamente.

```bash
# Instalar Docker
curl -fsSL https://get.docker.com | sh

# Instalar Docker Compose
apt install -y docker-compose

# Clonar e configurar
cd /opt
git clone https://github.com/seu-usuario/hermes-agent.git
cd hermes-agent

# Configurar
cat > config.json << 'EOF'
{
  "temas": ["ofertas do dia", "eletronicos", "casa e jardim"],
  "horarios": ["09:00"],
  "limite_por_tema": 5,
  "enabled": true
}
EOF

# Iniciar
docker-compose up -d

# Agendar execução diária (6h da manhã)
echo "0 6 * * * root cd /opt/hermes-agent && docker-compose exec hermes python hermes_daily.py" > /etc/cron.d/hermes-daily
```

---

## Deploy de Atualizações

Quando o repositório atualizar:

```bash
cd /opt/shopee-publisher-v3
git pull
rm -rf .next
npm install
npx prisma generate
npx next build
cp -r .next/static .next/standalone/.next/static
pm2 restart shopee-publisher
```

---

## Comandos Úteis

```bash
# Verificar status
pm2 status

# Ver logs
pm2 logs shopee-publisher

# Reiniciar
pm2 restart shopee-publisher

# Parar
pm2 stop shopee-publisher

# Verificar banco de dados
sqlite3 /opt/shopee-publisher-v3/prisma/prod.db ".tables"
sqlite3 /opt/shopee-publisher-v3/prisma/prod.db "SELECT * FROM User;"
```

---

## Portas necessárias

| Porta | Serviço | Obrigatório? |
|---|---|---|
| 3003 | App Next.js | Sim |
| 443 | HTTPS (Cloudflare Tunnel) | Se usar domínio |
| 22 | SSH | Sim (para manutenção) |

---

## Troubleshooting

**App não inicia:**
```bash
pm2 logs shopee-publisher --lines 50
# Verificar se o .next/standalone existe
ls -la .next/standalone/server.js
```

**Banco de dados não existe:**
```bash
DATABASE_URL="file:/opt/shopee-publisher-v3/priso/prod.db" npx prisma db push
```

**ffmpeg não encontrado:**
```bash
which ffmpeg  # Deve retornar /usr/bin/ffmpeg
apt install -y ffmpeg
```

**Porta 3003 em uso:**
```bash
lsof -i :3003
# Mude a porta no ecosystem.config.js
```

**Permissões:**
```bash
chown -R runner:runner /opt/shopee-publisher-v3
chmod -R 755 /opt/shopee-publisher-v3
```

---

## Fluxo de Deploy Rapido (dia a dia)

### Regra de ouro
NUNCA edite codigo diretamente no VPS. Todo codigo nasce no seu PC -> commit
no GitHub -> deploy no servidor. Assim o servidor nunca diverge do repo e voce
nunca perde trabalho.
### Deploy (background, nao trava)
    cd /opt/shopee-publisher-v3
    ./deploy-bg.sh                  # inicia em background
    tail -f /tmp/deploy-latest.log  # acompanhe (Ctrl+C sai do tail)

Quando aparecer `=== DONE em Ns ===` terminou e o health check passou.
Dura ~2 min. O site fica off so nos ultimos segundos (restart).
### Verificar saude
    pm2 status                                  # online?
    curl -s localhost:3003/login-euquero/api/health   # {"ok":true}
    pm2 logs shopee-publisher --lines 30        # logs (Ctrl+C sai)

### Comandos PM2 essenciais
- pm2 status : lista processos
- pm2 logs shopee-publisher --lines 50 : ultimos logs
- pm2 restart shopee-publisher : reinicia (sem rebuild)
- pm2 stop shopee-publisher : para
- pm2 monit : monitor CPU/mem em tempo real
### Onde o que mora
- /opt/shopee-publisher-v3/ : codigo + build
- /opt/shopee-publisher-v3/prisma/prod.db : banco SQLite producao
- /opt/shopee-publisher-v3/logs/ : logs PM2 (out.log, err.log)
- /opt/media/ : midia temporaria
- /tmp/deploy-latest.log : log do ultimo deploy

### PM2 em 30s
PM2 e so um "baba" do processo Node: mantem o app no ar 24/7 e reinicia se
travar. Os problemas de deploy vem do FLUXO (codigo solto, deploy manual),
nao do PM2. Seguindo a regra de ouro, o PM2 fica invisivel.
