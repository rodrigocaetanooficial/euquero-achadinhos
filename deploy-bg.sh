#!/bin/bash
# Deploy em BACKGROUND: não trava o terminal.
# Mostra onde ver o progresso e como acompanhar.
# Uso:  ./deploy-bg.sh
set -e
cd /opt/shopee-publisher-v3
TS=$(date +%Y%m%d_%H%M%S)
LOGFILE="/tmp/deploy_${TS}.log"
LATEST="/tmp/deploy-latest.log"

nohup ./deploy.sh > "$LOGFILE" 2>&1 &
PID=$!
ln -sf "$LOGFILE" "$LATEST"
echo "Deploy iniciado em background (PID $PID)"
echo "Log:      $LOGFILE"
echo "Atalho:   /tmp/deploy-latest.log"
echo ""
echo "Acompanhe:  tail -f $LATEST"
echo "Cancelar:   kill $PID"
