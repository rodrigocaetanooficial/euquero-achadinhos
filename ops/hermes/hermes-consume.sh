#!/usr/bin/env bash
#
# Consume the next pending product from the Hermes queue and publish it via
# the running Next.js app's /api/hermes/consume endpoint.
#
# Env:
#   PORT              Bound port of the Next.js app (default: 3003)
#   SHOPEE_PUBLISHER_API_KEY  Bearer key accepted by /api/hermes/consume
#   CONSUME_TIMEOUT   Curl timeout seconds (default: 300)
#
# Cron expectation: every minute, all day. Fires at the cadence defined in
# the crontab (UTC). The script drains one product per fire.

set -euo pipefail

PORT="${PORT:-3003}"
TIMEOUT="${CONSUME_TIMEOUT:-300}"

if [[ -z "${SHOPEE_PUBLISHER_API_KEY:-}" ]]; then
  echo "[hermes-consume] SHOPEE_PUBLISHER_API_KEY not set; exiting." >&2
  exit 2
fi

# Tolerate next-server being down between restarts.
# /api/hermes/status requires ?executionId= and returns 400 when missing, making
# it useless as a liveness probe. /api/hermes/queue is the cheapest per-tick
# endpoint: 200 = queue exists, 404 = server alive but no queue file yet, either
# way curl --fail is rejected only on connection errors.
if ! curl --silent --fail --max-time 5 -H "Authorization: Bearer ${SHOPEE_PUBLISHER_API_KEY}" "http://127.0.0.1:${PORT}/api/hermes/queue" >/dev/null; then
  echo "[hermes-consume] next-server not reachable on :${PORT}; skipping tick." >&2
  exit 0
fi

response="$(curl --silent --max-time "${TIMEOUT}" \
  -H "Authorization: Bearer ${SHOPEE_PUBLISHER_API_KEY}" \
  -X POST \
  -H "Content-Type: application/json" \
  -d '{"source":"hermes-consume-cron"}' \
  "http://127.0.0.1:${PORT}/api/hermes/consume")"

echo "[hermes-consume] $(date -u +%FT%TZ) ${response}"
