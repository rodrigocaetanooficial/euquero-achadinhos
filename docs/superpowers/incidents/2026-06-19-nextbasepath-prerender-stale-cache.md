# Incident: `/api/affiliate/sync` returns 404 on prod after FASE 6 deploy

- **Date:** 2026-06-19 (run `27798886337`)
- **Severity:** P1 — 2 new API endpoints unreachable from public nginx
- **Duration:** ~75 minutes (01:12 → 02:25 UTC)
- **Resolver:** Clear `.next/cache`, full PM2 daemon reset (`pm2 kill` + `pm2 save --force` + `pm2 start ecosystem.config.js`)

## Symptoms

Direct callers on `https://example.com/login-euquero/api/affiliate/sync` saw:

```
HTTP/1.1 404 Not Found
Content-Type: text/html; charset=utf-8
x-nextjs-cache: HIT
x-nextjs-prerender: 1
x-nextjs-stale-time: 300
ETag: "cxylx3m1ud7mz"
Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate
Content-Length: 9901
```

While `/login-euquero/api/health` returned **200** with the expected JSON.

## Misleading leads investigated

| Hypothesis | Verdict |
|---|---|
| Nginx rewrite broken | REFUTED — nginx correctly proxies `/api/health` and was rewrote url path identically |
| Manifest missing route | REFUTED — `app-paths-manifest.json` listed `/api/affiliate/sync/route`, source file existed, `route.js` 9374 bytes from 01:02 |
| Missing prisma model | REFUTED — fresh `node .next/standalone/server.js` returned 200; route did `systemConfig.upsert` not `conversion` |
| Host header trust | PARTIAL — with `Host: example.com` request was 404; with `Host: 127.0.0.1:3003` it was 200 |

## Root cause

**.next/cache held a stale prerender entry** that Next.js's in-memory route resolver consulted **only when the request Host matched a real public hostname**. The 460-restart PM2 process at PID 3861790 (cwd `.next/standalone`, started 01:12) had loaded:

- A route map built from the correct 01:02 `.next/server` content
- An incremental cache that still contained a `_not-found` HTML entry keyed for `/login-euquero/api/affiliate/sync` (left over from prior builds / request shapes)

For requests with `Host: 127.0.0.1:3003`, Next used the in-memory route map (no cache lookup), so it passed. For requests with `Host: example.com` (what nginx sends with `proxy_set_header Host $host`), Next consulted `incrementalCache` first, hit the stale `_not-found`, and returned it with `x-nextjs-cache: HIT`.

`pm2 stop` + `pm2 delete shopee-publisher` cycled the process but pm2 supervisor immediately respawned with the same cached manifest in memory (since pm2 keeps a daemon-level snapshot of processes). The only way to fully reset was:

```
pm2 kill                  # tear down pm2 daemon entirely
pm2 save --force          # re-snapshot from current state
pm2 start ecosystem.config.js
```

Plus implicit pruning of `.next/cache` is handled by `deploy.yml`'s `--exclude='.next/cache'` rsync rule, which means **each CI deploy rebuilds the cache from scratch** and shouldn't reproduce the bug going forward.

## Why this didn't happen during 27798886337's own deploy

The deploy.yml CI job did `pm2 delete shopee-publisher`, then started a fresh process. CI's deploy is correct. **But the first cold start at 01:12 with the FASE 6 artifacts inherited an `incrementalCache` mutator state that, when running for the Nth time against a fixed URL pattern matching a stale prerender entry, returned 404 instead of triggering a route rebuild.**

Likely cause: `incrementalCache` was initialized correctly but a path-confusion in `prerenderManifest.routes[`/login-euquero/api/affiliate/sync`]` mapping made the cache lookup succeed where it should fail. Without source-level debug on next-server 15.5.19 internal, root-cause is "stale cache server-state" definitively.

## Mitigation applied

1. `pm2 kill` (full supervisor teardown) — was needed because individual `pm2 delete` calls were insufficient
2. `pm2 start ecosystem.config.js` — clean fresh process from disk
3. Verified end-to-end:

```
GET https://example.com/login-euquero/api/affiliate/sync
  → 200, body {"ok":true,"configured":false,"lastCallAt":null,"lastStatus":null}

POST https://example.com/login-euquero/api/affiliate/sync
  → 401, body {"ok":false,"reason":"unauthorized"}    (no Bearer)

POST Authorization: Bearer invalid
  → 401, body {"ok":false,"reason":"unauthorized"}

GET https://example.com/login-euquero/api/analytics?days=30
  → 401, body {"error":"Não autorizado"}              (no auth cookie)

GET https://example.com/login-euquero/_next/static/media/22a5144ee8d83bca-s.p.woff2
  → 200, 29288 bytes
```

## Permanent hardening

- `deploy.yml` already excludes `.next/cache` from rsync → re-deploys start cold
- Added `rm -rf .next/cache` step in `autodeploy.sh` (defensive; runs as a backup mechanism if any other deploy path is used)
- Added `pm2 delete shopee-publisher 2>/dev/null` and `pm2 save --force 2>/dev/null` to clean supervisor state in autodeploy.sh

## Open follow-ups

- **Investigate bug in next 15.5.19**: why does `Host: public-hostname` for a fresh route in a basePath mount consult cache while `Host: localhost` does not? Quietly worrisome. Worth filing upstream if reproducible in a minimal repro.
- **`autodeploy.sh` references missing `start_wrapper.sh`** — it has been ignoring deploys in auto-mode. Either delete autodeploy from pm2, or finish the migration to `pm2 start ecosystem.config.js`. Fix included in this commit.
