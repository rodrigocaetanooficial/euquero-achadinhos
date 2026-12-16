#!/bin/bash
# Deploy do shopee-publisher-v3.
# Uso:  ./deploy.sh           (foreground)   |   ./deploy-bg.sh  (background)
# Roda em background com:  nohup ./deploy.sh > /tmp/deploy.log 2>&1 &
set -euo pipefail
cd /opt/shopee-publisher-v3
# Trava: dois deploys ao mesmo tempo (ou um deploy + autodeploy) fazem dois
# `next build` no mesmo .next e o build quebra no meio, sem app no ar.
exec 9>/var/lock/shopee-publisher-deploy.lock
flock 9
LOGDIR=logs; mkdir -p "$LOGDIR"
SECONDS=0
say() { echo "[$(date '+%H:%M:%S')] $*"; }
say "=== git pull ==="
git fetch origin main
git reset --hard origin/main
# limpa apenas arquivos não rastreados, preservando logs/ e .env
git clean -fd -e logs -e '*.log' -e .env

say "=== install deps ==="
npm install
npm install lightningcss-linux-x64-gnu@1.32.0 --no-save 2>/dev/null || true

say "=== database migration ==="
npx prisma db push --accept-data-loss

say "=== stop app before build to release file locks ==="
if [ "$(whoami)" = "root" ]; then
  pm2 delete shopee-publisher 2>/dev/null || true
  sudo -u runner pm2 delete shopee-publisher 2>/dev/null || true
else
  pm2 delete shopee-publisher 2>/dev/null || true
fi
pkill -f "next-server" 2>/dev/null || true
pkill -f "next-router-worker" 2>/dev/null || true
sleep 2

say "=== clean build cache ==="
rm -rf .next
say "=== build ==="
npx next build
say "=== copy static ==="
cp -r .next/static .next/standalone/.next/static
cp -r public .next/standalone/public

say "=== fix permissions for nginx ==="
chmod o+x /opt 2>/dev/null || true
chmod o+x /opt/shopee-publisher-v3 2>/dev/null || true
chmod -R o+rX .next
chmod -R o+rX public


say "=== restart PM2 ==="
pm2 delete shopee-publisher 2>/dev/null || true
pm2 start ecosystem.config.js
pm2 save

say "=== health check ==="
sleep 6
for i in 1 2 3 4 5; do
  if curl -sf http://localhost:3003/api/health >/dev/null; then
    say "OK: health check passou"; curl -s http://localhost:3003/api/health; echo
    say "=== DONE em ${SECONDS}s ==="; exit 0
  fi
  say "aguardando app subir... ($i/5)"; sleep 4
done
say "ERRO: health check falhou apos restart. Verifique: pm2 logs shopee-publisher --lines 30"
exit 1
