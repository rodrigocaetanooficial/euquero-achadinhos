#!/bin/bash
# Auto-deploy: polls GitHub every 60s, deploys on new commits
# Run via PM2: pm2 start autodeploy.sh --name autodeploy
REPO_DIR="/opt/shopee-publisher-v3"
BRANCH="main"

while true; do
  cd "$REPO_DIR"
  git fetch origin "$BRANCH" 2>/dev/null
  
  LOCAL=$(git rev-parse HEAD)
  REMOTE=$(git rev-parse "origin/$BRANCH")
  
  if [ "$LOCAL" != "$REMOTE" ]; then
    echo "[$(date)] New commits detected! Deploying..."
    git pull origin "$BRANCH"
    npm ci --omit=optional
    npm install lightningcss-linux-x64-gnu@1.32.0 --no-save 2>/dev/null || true
    npx next build
    cp -r .next/static .next/standalone/.next/static

    # CRITICAL: clear Next.js prerender cache before restart.
    # Stale .next/cache causes next-server to serve prerendered "_not-found"
    # HTML for newly added routes (Host:example.com + basePath:/login-euquero
    # case), surfacing as 404 with x-nextjs-cache:HIT after deploy.
    rm -rf .next/cache
    echo "[$(date)] Cleared .next/cache"

    pm2 delete shopee-pub 2>/dev/null
    sleep 2
    pm2 delete shopee-publisher 2>/dev/null
    sleep 1
    pm2 save --force 2>/dev/null
    pm2 start "$REPO_DIR/ecosystem.config.js" --name shopee-pub
    echo "[$(date)] Deploy complete!"
  fi

  sleep 60
done
