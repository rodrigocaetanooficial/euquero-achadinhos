#!/bin/bash
# ============================================================
# Setup automático - Shopee Publisher V3
# Execute como root em um VPS Ubuntu/Debian fresh
# ============================================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}=== Shopee Publisher V3 - Setup Automático ===${NC}"
echo ""

# ---------- 1. Dependências do sistema ----------
echo -e "${YELLOW}[1/8] Instalando dependências do sistema...${NC}"
apt update -qq
apt install -y -qq curl git ffmpeg sqlite3 > /dev/null 2>&1
echo -e "${GREEN}  ✓ Dependências do sistema instaladas${NC}"

# ---------- 2. Node.js ----------
echo -e "${YELLOW}[2/8] Instalando Node.js 18...${NC}"
if ! command -v node &> /dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_18.x | bash - > /dev/null 2>&1
  apt install -y -qq nodejs > /dev/null 2>&1
fi
echo -e "${GREEN}  ✓ Node.js $(node -v) instalado${NC}"

# ---------- 3. PM2 ----------
echo -e "${YELLOW}[3/8] Instalando PM2...${NC}"
if ! command -v pm2 &> /dev/null; then
  npm install -g pm2 > /dev/null 2>&1
fi
echo -e "${GREEN}  ✓ PM2 instalado${NC}"

# ---------- 4. Docker (opcional) ----------
echo -e "${YELLOW}[4/8] Instalando Docker...${NC}"
if ! command -v docker &> /dev/null; then
  curl -fsSL https://get.docker.com | sh > /dev/null 2>&1
  apt install -y -qq docker-compose > /dev/null 2>&1
fi
echo -e "${GREEN}  ✓ Docker instalado${NC}"

# ---------- 5. Clonar repositório ----------
echo -e "${YELLOW}[5/8] Clonando repositório...${NC}"
INSTALL_DIR="/opt/shopee-publisher-v3"
if [ ! -d "$INSTALL_DIR" ]; then
  git clone https://github.com/rodrigocaetanooficial/euquero-achadinhos.git $INSTALL_DIR
fi
cd $INSTALL_DIR
echo -e "${GREEN}  ✓ Repositório clonado em $INSTALL_DIR${NC}"

# ---------- 6. Instalar dependências Node e buildar ----------
echo -e "${YELLOW}[6/8] Instalando dependências e buildando...${NC}"
npm install > /dev/null 2>&1
npx prisma generate > /dev/null 2>&1
npx next build > /dev/null 2>&1
cp -r .next/static .next/standalone/.next/static
echo -e "${GREEN}  ✓ Build completo${NC}"

# ---------- 7. Configurar banco de dados ----------
echo -e "${YELLOW}[7/8] Configurando banco de dados...${NC}"
mkdir -p /opt/media
DATABASE_URL="file:$INSTALL_DIR/prisma/prod.db" npx prisma db push > /dev/null 2>&1
echo -e "${GREEN}  ✓ Banco de dados criado${NC}"

# ---------- 8. Configurar PM2 ----------
echo -e "${YELLOW}[8/8] Configurando PM2...${NC}"

# Gerar AUTH_SECRET
AUTH_SECRET=$(openssl rand -hex 32)

# Perguntar o IP/domínio do servidor
echo ""
read -p "Digite o IP ou domínio do servidor (ex: 192.168.1.100 ou meuapp.com): " SERVER_HOST
SERVER_URL="http://${SERVER_HOST}:3003"

# Criar ecosystem.config.js personalizado
cat > ecosystem.config.js << EOF
module.exports = {
  apps: [
    {
      name: "shopee-publisher",
      script: ".next/standalone/server.js",
      cwd: "$INSTALL_DIR",
      instances: 1,
      exec_mode: "fork",
      env: {
        NODE_ENV: "production",
        PORT: 3003,
        HOSTNAME: "0.0.0.0",
        DATABASE_URL: "file:$INSTALL_DIR/prisma/prod.db",
        AUTH_SECRET: "$AUTH_SECRET",
        AUTH_URL: "$SERVER_URL",
        NEXT_PUBLIC_APP_URL: "$SERVER_URL",
        AUTH_TRUST_HOST: "true",
        FFMPEG_PATH: "/usr/bin/ffmpeg",
        MEDIA_STORAGE_PATH: "/opt/media",
      },
      error_file: "./logs/err.log",
      out_file: "./logs/out.log",
      merge_logs: true,
      max_memory_restart: "512M",
      autorestart: true,
      watch: false,
      max_restarts: 50,
      restart_delay: 4000,
    },
  ],
}
EOF

pm2 start ecosystem.config.js
pm2 save
pm2 startup > /dev/null 2>&1

echo -e "${GREEN}  ✓ PM2 configurado e rodando${NC}"

# ---------- Criar primeira conta de admin ----------
echo -e "${YELLOW} Criando conta de administrador...${NC}"
ADMIN_API_KEY="sp-v3-$(openssl rand -hex 24)"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-$(openssl rand -hex 6)}"
ADMIN_PASSWORD_HASH=$(node -e "const bcrypt = require('bcryptjs'); bcrypt.hash(process.argv[1], 10).then(h => console.log(h))" "$ADMIN_PASSWORD" 2>/dev/null)

if [ -n "$ADMIN_PASSWORD_HASH" ]; then
  sqlite3 "$INSTALL_DIR/prisma/prod.db" "INSERT OR IGNORE INTO User (id, username, name, passwordHash, role, apiKey, enabled, createdAt, updatedAt) VALUES ('admin-1', 'admin', 'Administrador', '$ADMIN_PASSWORD_HASH', 'admin', '$ADMIN_API_KEY', 1, datetime('now'), datetime('now'));"
  echo -e "${GREEN}  ✓ Conta 'admin' criada${NC}"
  echo ""
  echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${GREEN}  LOGIN: admin / $ADMIN_PASSWORD${NC}"
  echo -e "${GREEN}  API KEY: $ADMIN_API_KEY${NC}"
  echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
fi

echo ""
echo -e "${GREEN}=== Setup completo! ===${NC}"
echo ""
echo -e "App rodando em: ${YELLOW}$SERVER_URL${NC}"
echo -e "Login: ${YELLOW}admin / $ADMIN_PASSWORD${NC}"
echo ""
echo -e "Próximos passos:"
echo -e "  1. Acesse $SERVER_URL e faça login"
echo -e "  2. Vá em Configurações → Plataformas e adicione suas credenciais"
echo -e "  3. (Opcional) Configure Cloudflare Tunnel para HTTPS"
echo -e "  4. (Opcional) Configure o Hermes Agent para automação"
echo ""
echo -e "Para ver logs: ${YELLOW}pm2 logs shopee-publisher${NC}"
echo -e "Para reiniciar: ${YELLOW}pm2 restart shopee-publisher${NC}"
