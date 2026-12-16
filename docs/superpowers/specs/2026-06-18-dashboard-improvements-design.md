# Design Spec: Dashboard Improvements

## Overview

6 targeted changes to the Shopee Publisher v3 dashboard: enhanced analytics with platform source tags, richer War Room data, removal of the legacy panel, cleaner page headers, consistent user identity, and admin self-delete protection.

---

## Change 1: Analytics - Platform Source Tags per Product

### Goal
Show which platforms (WhatsApp, Instagram, Facebook, etc.) generated clicks for each product in the "Produtos Mais Clicados" section.

### API Changes (`src/app/api/analytics/route.ts`)

Modify `topClickedProducts` to include per-platform click breakdown:

```typescript
topClickedProducts: Array<{
  name: string
  productUrl: string
  shortCode: string
  clicks: number
  clicksByPlatform: Array<{ platform: string; count: number }>
}>
```

**Query approach:** For each top link, query `linkClick.groupBy({ by: ["platform"], where: { linkId } })`. Batch all link IDs into a single grouped query to avoid N+1.

### UI Changes (`src/app/(dashboard)/analytics/page.tsx`)

Below each product name and progress bar, render platform tags:

```
[Fone Bluetooth TWS]  /A3K9XM          234 cliques
[████████████████░░░░]
[whatsapp: 120] [instagram: 80] [facebook: 34]
```

Each tag: `Badge` component with `PlatformIcon` + platform label + count.

### Files
- `src/app/api/analytics/route.ts` (modify query + response shape)
- `src/app/(dashboard)/analytics/page.tsx` (render tags)

---

## Change 2: War Room - Additional Data

### Goal
Add 3 data sections to the War Room: recent errors, platform metrics, and keep existing live clicks.

### Layout Change

Current 3-column layout (`lg:grid-cols-4`) stays as 4 columns. Reposition content:
- Col 1 (lg:col-span-1): Fila de Envios (existing, unchanged)
- Col 2 (lg:col-span-1): **Novo** - Erros Recentes + Métricas por Plataforma
- Col 3 (lg:col-span-1): Distribuidor de Links (existing, move from col-span-2 to col-span-1)
- Col 4 (lg:col-span-1): Cliques em Tempo Real + Canais Ativos (existing, unchanged)

The central publish editor reduces from 2 cols to 1 col to make room. The editor still fits because it's a simple form.

### New Sections

**Erros Recentes (top of Col 2):**
- Query: `prisma.error.findMany({ where: { execution: { userId } }, orderBy: { timestamp: "desc" }, take: 5 })`
- Display: compact list with level badge (critical/error/warning), message, timestamp
- Empty state: "Sem erros recentes"

**Métricas por Plataforma (bottom of Col 2):**
- Query: `prisma.executionResult.groupBy({ by: ["platform"], where: { execution: { userId } }, _count: true })`
- Display: grid of platform cards with total sends and success/fail split
- Include platform color indicators

### Data Fetching

All queries added to the existing `Promise.all` in the server component. No new API endpoints needed.

### Files
- `src/app/(dashboard)/page.tsx` (add queries + render new sections)

---

## Change 3: Delete Legacy Panel

### Goal
Remove the classic dashboard. Keep only War Room as the home page.

### Actions

1. **Delete** `src/app/(dashboard)/legacy/page.tsx`
2. **Remove** sidebar entry: `{ href: "/legacy", icon: LayoutDashboard, label: "Painel Clássico" }` from `mainNav` in `src/components/app-sidebar.tsx`
3. **Remove** the "Ver Painel Clássico" button in War Room header (`src/app/(dashboard)/page.tsx` lines 121-125)

### Files
- `src/app/(dashboard)/legacy/page.tsx` (delete)
- `src/components/app-sidebar.tsx` (remove nav entry)
- `src/app/(dashboard)/page.tsx` (remove button + Link import if unused)

---

## Change 4: Remove Page Description Subtitles

### Goal
Clean up page headers by removing the `<p>` description below each `<h1>`.

### Pages to Modify

| Page | File | Line to Remove |
|------|------|----------------|
| Analytics | `src/app/(dashboard)/analytics/page.tsx` | 65 |
| War Room | `src/app/(dashboard)/page.tsx` | 116 |
| Profile | `src/app/(dashboard)/profile/page.tsx` | 171 |

### Pattern

Remove this line from each page:
```tsx
<p className="text-sm text-muted-foreground mt-0.5">...</p>
```

### Files
- `src/app/(dashboard)/analytics/page.tsx`
- `src/app/(dashboard)/page.tsx`
- `src/app/(dashboard)/profile/page.tsx`

---

## Change 5: Fix Sidebar/Profile User Identity

### Problem
- Sidebar reads `localStorage.getItem("user_name")` → shows "Rodrigo" (set by profile save)
- Profile uses `currentUser.name` from mock data → shows "Administrador"
- Neither reflects the actual authenticated user from the database

### Solution

**Sidebar (`src/components/app-sidebar.tsx`):**
- On mount, fetch user data from `/api/auth/session` or a new lightweight endpoint
- Store in state, fall back to localStorage if unavailable
- Remove hardcoded "Administrador" label, show user role from session

**Profile (`src/app/(dashboard)/profile/page.tsx`):**
- Fetch current user from session API instead of `currentUser` mock data
- Pre-fill form with real user data (name, email)
- Save should persist to database via API, not just localStorage

### Approach
Both sidebar and profile fetch user data from the existing next-auth session. Profile saves update the database via a new PUT endpoint.

- Sidebar: fetch session on mount, display `user.name` and `user.role`
- Profile: fetch session to pre-fill form; save calls `PUT /api/user/profile` which updates `User.name` and `User.email` in the database via Prisma

### Files
- `src/components/app-sidebar.tsx` (fetch from session)
- `src/app/(dashboard)/profile/page.tsx` (fetch from session, save via API)
- `src/app/api/user/profile/route.ts` (new: PUT endpoint to update user name/email)

---

## Change 6: Hide Delete Profile for Admins

### Goal
Administrators cannot delete their own profile. Only regular users see the "Zona de Perigo" section.

### Implementation

In `src/app/(dashboard)/profile/page.tsx`:
- Get user role from session/auth
- Conditionally render the Danger Zone card: `{role !== "admin" && (<Card>...</Card>)}`

### Files
- `src/app/(dashboard)/profile/page.tsx`

---

## Execution Order

1. Change 3 (delete legacy) - cleanest, no dependencies
2. Change 4 (remove descriptions) - simple text removal
3. Change 6 (hide delete for admin) - simple conditional
4. Change 5 (fix user identity) - requires auth integration
5. Change 1 (analytics platform tags) - API + UI changes
6. Change 2 (War Room data) - most complex, new sections

## Verification

After each change:
- `npm run build` passes
- `npm run lint` passes
- Visual check in browser
