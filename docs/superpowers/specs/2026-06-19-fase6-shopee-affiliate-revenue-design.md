# FASE 6 — Shopee Affiliate Revenue Tracking

Spec date: 2026-06-19
Status: approved

## Goal

Surface Shopee Open Affiliate revenue (orders, commission, conversion rate) in
the analytics dashboard. Today we publish affiliate links and track clicks but
have no visibility on downstream conversions.

## Constraints

- TDD: aggregate logic in pure functions, tested before integration.
- No new chart libraries (reuse `<DailyChart/>` from FASE 5).
- No paid Shopee Open Affiliate data dependency at deploy time — the sync route
  must be a **stub** that logs and returns a structured "not configured" reason
  so prod deploys without secrets don't crash.
- Single SQLite file (production runs on `DATABASE_URL=file:./dev.db`).

## Design

### 1. Schema (new model)

```prisma
model Conversion {
  id              String   @id @default(cuid())
  userId          String?
  itemId          String?  // shopee item id
  shortCode       String?  // links Conversion back to Link.shortCode
  orderId         String   @unique // shopee order id (de-dupe upsert)
  commissionCents Int      @default(0)
  orderAmountCents Int     @default(0)
  status          String   @default("pending") // "pending" | "approved" | "paid" | "rejected"
  currency        String   @default("BRL")
  raw             String?  // JSON snapshot from shopee open api
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  @@index([userId])
  @@index([createdAt])
  @@index([status])
}
```

`Conversion` is intentionally decoupled from `Link`/`Execution`: Shopee only
guarantees `orderId`; joins to `Link` happen by `shortCode` if present.

### 2. Pure module — `src/lib/conversion-aggregate.ts`

Functions:
- `toRevenueCents(c: ConversionLike): number` — sums order amount or commission
  per conversion status:
  - `paid` → uses `commissionCents` (real revenue)
  - `approved` → also counts (pending payment)
  - `pending`/`rejected` → 0
- `aggregateConversionsByDay(conversions, opts)` — returns:
  ```ts
  {
    series: Array<{ date: string; revenueCents: number; orders: number }>
    totals: { revenueCents: number; orders: number; conversionRate: number }
  }
  ```
- `formatBRLFromCents(cents: number): string` — `R$ 1.234,56` (intl pt-BR).

`opts.tzOffsetMinutes` same semantics as `analytics-aggregate.ts`.

`conversionRate = orders / clicks` — passed in via `opts.clicks` (default 0 →
returns 0).

### 3. Sync route — `POST /api/affiliate/sync`

- Reads `SHOPEE_OPEN_AFFILIATE_APP_ID`, `SHOPEE_OPEN_AFFILIATE_SECRET` from env.
- If either missing → `200 { ok: false, reason: "shopee_open_affiliate_not_configured", inserted: 0 }` — does not 500.
- If configured: would do a real pull (out of scope; we ship stub).
- Auth: requires `x-api-key` (existing `apiKeyHeader`); no admin required for
  the stub (cron will use it later).
- Logs timestamp, lastCallAt to a SystemConfig key (1 row) for cron health.

### 4. Analytics route — `GET /api/analytics`

Add:
```ts
daily: {
  series: Array<{..., revenueCents: number, orders: number}>,
  totals: {..., revenueCents: number, orders: number, conversionRate: number}
}
```

Reads `Conversion` rows for `startDate..endDate`. Uses pure `aggregateConversionsByDay`.

### 5. UI — `/(dashboard)/analytics`

- New top KPI: **Receita Total** (R$ formatted) plus secondary row with **Pedidos** and **Conversão %.
- Fifth chart in the time-series grid: **Receita por dia (R$)** — values in
  BRL cents, label suffix `R$`.
- `<DailyChart titleSuffix="(R$)">` or new `<RevenueChart/>` (identical impl
  just with `currency` prop). Decision: reuse `<DailyChart/>`, format values via
  `formatBRLFromCents` at the data layer, pass as numbers.

## Out of scope (intentionally)

- Real Shopee Open Affiliate GraphQL pull — stub only.
- Hermes publishing Conversions to a chat (out of scope for this sprint).
- Per-platform revenue breakdown (not granular enough in Open Affiliate anyway).
- Payout / currency conversion (BRL only).

## Test plan

- `src/lib/conversion-aggregate.test.ts` (~12 tests):
  - `aggregateConversionsByDay` empty input → totals 0, series length matches
    EmptySeries range
  - `paid` + `approved` + `pending` mix → totals sum only paid+approved
  - tzOffsetMinutes affects bucket date
  - `conversionRate` math (orders/clicks)
  - `formatBRLFromCents(0)` → `R$ 0,00`
  - `formatBRLFromCents(123456)` → `R$ 1.234,56`
- Update `src/app/api/execute/execute-schemas.test.ts` does NOT need updating.
- `analytics-aggregate.test.ts` does NOT need updating (new field lives on its
  sibling module).

## Risk

- Adding `Conversion` table to **production SQLite** while deploy is mid-run.
  Mitigation: `prisma migrate deploy` is idempotent and additive; no rows lost.
  If migration fails, GitHub Action surfaces the error before PM2 restarts.
- Cron / GitHub Action scheduling is **not** in this spec — call out as next
  step in FASE 7 follow-up.
