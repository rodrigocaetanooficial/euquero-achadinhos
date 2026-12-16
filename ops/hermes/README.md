# Hermes pipeline on the Lightsail runner

`hermes_daily.py` (in `video-proxy/`) regenerates `/docker/hermes-queue/daily.json`
with 15 fresh Shopee offers per day. The Next.js app exposes
`POST /api/hermes/consume` which pops the next `pending` product and forwards it
to `/api/execute`. The `hermes-consume.sh` cron calls `/api/hermes/consume` every
minute (UTC) during the publishing window.

## Time zones

- The server runs with `TZ=Etc/UTC` (cron + log timestamps are UTC).
- `hermes_daily.py` tags its queue with `date` computed from `BRT = UTC-3`, so the
  scheduled "date" is the Brazil date even when cron fires early UTC.
- The cron `5 8-21 * * *` that was in place only covered 05:05–18:05 BRT, missing
  any post scheduled for the evening. The fix uses `*/1 8-23 * * *` BRT ↔ UTC mapping:

  | UTC cron           | BRT hour |
  |---|---|
  | `*/1 11-23 * * *`  | 08:00–20:00 BRT (full publishing day) |
  | `*/1 0-3 * * *`    | 21:00–00:00 BRT (overnight bridge)    |
  | `0 10 * * *`       | 07:00 BRT (regenerate queue daily)    |

  The script's own `BRT`-aware `datetime.now(BRT).strftime("%Y-%m-%d")` continues
  to give the correct local date so the queue stays coherent across TZ seams.

## Files

| Repo path                          | Server path                    |
|---|---|
| `video-proxy/hermes_daily.py`      | `/opt/hermes-daily/hermes_daily.py` |
| `ops/hermes/hermes-consume.sh`     | `/opt/hermes-consume.sh`              |
| —                                  | `/docker/hermes-queue/daily.json`    |
| —                                  | `/var/log/hermes-daily.log`          |
| —                                  | `/etc/cron.d/hermes`                 |

## Fix workflow

Run `.github/workflows/hermes-fix.yml` (manual dispatch):
- `mode=diagnose` — capture logs, queue, crontab, version diffs (no changes)
- `mode=apply` — sync scripts, install `python3-requests`, rewrite crontab, run
  one consume tick to drain any backlog.
- `regen-now` (input flag, optional with apply) — manually regenerate today’s
  queue immediately instead of waiting for the `0 10 UTC` cron.
