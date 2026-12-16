// AUTH_SECRET: PM2 ganha do .env, então o literal de exemplo abaixo virava a
// chave real de assinatura da sessão em produção (quem tem o repo forja login).
// Agora o segredo vem do .env; sem valor real o app nem sobe.
const fs = require("fs");
const path = require("path");

function envFileValue(key) {
  try {
    const raw = fs.readFileSync(path.join(__dirname, ".env"), "utf8");
    for (const line of raw.split("\n")) {
      const clean = line.trim();
      if (clean.startsWith(key + "=")) {
        return clean.slice(key.length + 1).trim().replace(/^["']|["']$/g, "");
      }
    }
    return undefined;
  } catch {
    return undefined;
  }
}

// Meta (Instagram OAuth de conexão + callback de exclusão de dados). O mesmo
// App Secret serve os dois; sem FACEBOOK_APP_SECRET no .env, cai no do Meta.
const META_APP_ID = envFileValue("META_APP_ID") || "";
const META_APP_SECRET = envFileValue("META_APP_SECRET") || "";
const FACEBOOK_APP_SECRET = envFileValue("FACEBOOK_APP_SECRET") || META_APP_SECRET;

const AUTH_SECRET = envFileValue("AUTH_SECRET") || process.env.AUTH_SECRET;
// Chave da API da SendPulse (automação comentário → DM). Fica só no .env:
// este arquivo é versionado no GitHub.
const SENDPULSE_API_KEY = envFileValue("SENDPULSE_API_KEY");
// Token dos endpoints de cron (/api/cron/facebook-comments etc). Mesmo padrão
// da chave acima: valor só no .env, este arquivo é versionado.
const CRON_SECRET = envFileValue("CRON_SECRET") || "";
if (!AUTH_SECRET || AUTH_SECRET.includes("GERE_COM")) {
  throw new Error(
    "AUTH_SECRET ausente ou ainda com o placeholder — defina um valor real em .env antes de subir o app."
  );
}

module.exports = {
  apps: [
    {
      name: "shopee-publisher",
      script: ".next/standalone/server.js",
      cwd: "/opt/shopee-publisher-v3",
      instances: 1,
      exec_mode: "fork",
      node_args: "--max-http-header-size=262144",
      env: {
        NODE_ENV: "production",
        PORT: 3003,
        HOSTNAME: "0.0.0.0",
        DATABASE_URL: "file:/opt/shopee-publisher-v3/prisma/prod.db",
        // vem do .env (ver topo do arquivo) — não volte a escrever o valor aqui
        AUTH_SECRET,
        // idem: só no .env, nunca neste arquivo versionado
        SENDPULSE_API_KEY,
        CRON_SECRET,
        AUTH_URL: "https://example.com",
        NEXT_PUBLIC_APP_URL: "https://example.com",
        AUTH_TRUST_HOST: "true",
        FFMPEG_PATH: "/usr/bin/ffmpeg",
        MEDIA_STORAGE_PATH: "/opt/media",
        // Fila da automação Hermes: mesmo caminho que hermes_daily.py usa
        // (QUEUE_DIR no script). Precisa existir nos DOIS lados — o Python
        // escreve daily.json/curation.json e o app lê. Sem esta var o app cai
        // no default, que é o mesmo caminho, mas vale deixar explícito.
        HERMES_QUEUE_DIR: "/docker/hermes-queue",
        // Meta: OAuth de conexão do Instagram (publicação) + callback de
        // exclusão de dados. Vêm do .env — este arquivo é versionado.
        META_APP_ID,
        META_APP_SECRET,
        FACEBOOK_APP_SECRET,
        // Shopee Open Affiliate API (https://open.affiliate.shopee.com.br) — keep in
        // sync with /opt/shopee-publisher-v3/.env so PM2 / standalone share values.
        SHOPEE_OPEN_AFFILIATE_APP_ID: "18338601001",
        SHOPEE_OPEN_AFFILIATE_SECRET: envFileValue("SHOPEE_OPEN_AFFILIATE_SECRET") || "",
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
