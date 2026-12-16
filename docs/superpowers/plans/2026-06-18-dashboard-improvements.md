# Dashboard Improvements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply 6 targeted improvements to the Shopee Publisher v3 dashboard: platform source tags in Analytics, richer War Room data, legacy panel removal, subtitle cleanup, consistent user identity, and admin self-delete protection.

**Architecture:** All changes are surgical edits to existing Next.js App Router pages and API routes. Server components fetch data via Prisma. No new frameworks or libraries needed. Follows existing patterns: shadcn/ui components, `api()` helper for client-side fetches, `authenticate()` for API routes.

**Tech Stack:** Next.js App Router, Prisma (SQLite), shadcn/ui, Lucide icons, next-auth (JWT strategy)

---

## File Map

| File | Action | Purpose |
|------|--------|---------|
| `src/app/(dashboard)/legacy/page.tsx` | Delete | Remove legacy panel |
| `src/components/app-sidebar.tsx` | Modify | Remove legacy nav entry, fetch user from session |
| `src/app/(dashboard)/page.tsx` | Modify | Remove legacy button + subtitle, add War Room data columns |
| `src/app/(dashboard)/analytics/page.tsx` | Modify | Remove subtitle, add platform tags per product |
| `src/app/api/analytics/route.ts` | Modify | Add clicksByPlatform to topClickedProducts |
| `src/app/(dashboard)/profile/page.tsx` | Modify | Remove subtitle, fetch from session, hide delete for admin |
| `src/app/api/user/profile/route.ts` | Create | PUT endpoint for profile updates |

---

## Task 1: Delete Legacy Panel

**Files:**
- Delete: `src/app/(dashboard)/legacy/page.tsx`
- Modify: `src/components/app-sidebar.tsx:22-36`
- Modify: `src/app/(dashboard)/page.tsx:120-125`

- [ ] **Step 1: Delete legacy page file**

```bash
del "C:\GitHub\shopee-publisher-v3\src\app\(dashboard)\legacy\page.tsx"
```

- [ ] **Step 2: Remove legacy nav entry from sidebar**

In `src/components/app-sidebar.tsx`, remove line 24:
```typescript
{ href: "/legacy", icon: LayoutDashboard, label: "Painel Clássico" },
```

The `mainNav` array should become:
```typescript
const mainNav = [
  { href: "/", icon: LayoutDashboard, label: "War Room" },
  { href: "/executions", icon: History, label: "Execuções" },
  { href: "/links", icon: Link2, label: "Links" },
  { href: "/scheduler", icon: Calendar, label: "Agendador" },
  {
    label: "Mídia", icon: ImageIcon,
    children: [
      { href: "/media/overlays", label: "Overlays", icon: MonitorPlay },
      { href: "/media/music", label: "Músicas", icon: Music },
    ],
  },
  { href: "/analytics", icon: BarChart3, label: "Analytics" },
]
```

- [ ] **Step 3: Remove legacy button from War Room**

In `src/app/(dashboard)/page.tsx`, remove lines 121-125:
```typescript
<Link href="/legacy">
  <Button variant="outline" size="sm" className="rounded-xl text-xs font-semibold shadow-xs">
    Ver Painel Clássico
  </Button>
</Link>
```

Also remove the unused `Link` import if no other `Link` usage remains in the file. Check first — the file may not use `Link` elsewhere.

- [ ] **Step 4: Verify build**

Run: `npm run build 2>&1 | Select-String -Pattern "error|Error|ERROR" -CaseSensitive:$false | Select-Object -First 10`
Expected: No errors related to legacy page

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: remove legacy dashboard panel"
```

---

## Task 2: Remove Page Description Subtitles

**Files:**
- Modify: `src/app/(dashboard)/analytics/page.tsx:65`
- Modify: `src/app/(dashboard)/page.tsx:116`
- Modify: `src/app/(dashboard)/profile/page.tsx:171`

- [ ] **Step 1: Remove subtitle from Analytics page**

In `src/app/(dashboard)/analytics/page.tsx`, delete line 65:
```tsx
<p className="text-sm text-muted-foreground mt-0.5">Analise o engajamento e métricas de conversão das suas publicações.</p>
```

- [ ] **Step 2: Remove subtitle from War Room page**

In `src/app/(dashboard)/page.tsx`, delete line 116:
```tsx
<p className="text-sm text-muted-foreground mt-0.5">Visão consolidada, publicação em massa e cliques ao vivo.</p>
```

- [ ] **Step 3: Remove subtitle from Profile page**

In `src/app/(dashboard)/profile/page.tsx`, delete line 171:
```tsx
<p className="text-sm text-muted-foreground mt-0.5">Gerencie suas informações pessoais e segurança da conta.</p>
```

- [ ] **Step 4: Verify build**

Run: `npm run build 2>&1 | Select-String -Pattern "error|Error|ERROR" -CaseSensitive:$false | Select-Object -First 10`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: remove page description subtitles"
```

---

## Task 3: Hide Delete Profile for Admins

**Files:**
- Modify: `src/app/(dashboard)/profile/page.tsx:408-426`

- [ ] **Step 1: Add role check and conditional rendering**

In `src/app/(dashboard)/profile/page.tsx`, the profile page is a client component. It currently imports `currentUser` from mock data. We need to get the role from the session.

First, add state for the role. After the existing state declarations (around line 50), add:
```typescript
const [userRole, setUserRole] = useState<string>("user")
```

Then in the `useEffect` that reads from localStorage (around line 99-108), add a fetch to get the session:
```typescript
useEffect(() => {
  // ... existing localStorage code ...

  // Fetch role from session
  fetch(`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/api/auth/session`)
    .then(r => r.json())
    .then(data => {
      if (data?.user?.role) setUserRole(data.user.role)
    })
    .catch(() => {})
}, [])
```

Then wrap the Danger Zone card (lines 408-426) with a conditional:
```tsx
{userRole !== "admin" && (
  <Card className="shadow-xs border-red-500/30 bg-red-500/5 backdrop-blur-md rounded-2xl overflow-hidden">
    {/* ... existing Danger Zone content ... */}
  </Card>
)}
```

- [ ] **Step 2: Verify build**

Run: `npm run build 2>&1 | Select-String -Pattern "error|Error|ERROR" -CaseSensitive:$false | Select-Object -First 10`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: hide delete profile option for admin users"
```

---

## Task 4: Fix Sidebar/Profile User Identity

**Files:**
- Modify: `src/components/app-sidebar.tsx:84-108`
- Modify: `src/app/(dashboard)/profile/page.tsx:42-50,105-117`
- Create: `src/app/api/user/profile/route.ts`

- [ ] **Step 1: Create PUT endpoint for profile updates**

Create `src/app/api/user/profile/route.ts`:
```typescript
import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { authenticate } from "@/lib/auth-utils"

export async function PUT(request: Request) {
  const user = await authenticate(request)
  if (user instanceof NextResponse) return user

  const body = await request.json()
  const { name, email } = body

  if (!name || typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "Nome é obrigatório" }, { status: 400 })
  }
  if (!email || typeof email !== "string" || !email.includes("@")) {
    return NextResponse.json({ error: "Email inválido" }, { status: 400 })
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: name.trim(), email: email.trim() },
    select: { id: true, name: true, email: true, role: true, avatar: true },
  })

  return NextResponse.json(updated)
}
```

- [ ] **Step 2: Update sidebar to fetch user from session**

In `src/components/app-sidebar.tsx`, replace the localStorage-based name fetching (lines 99-108) with a session fetch. Replace the `useEffect` block:

```typescript
useEffect(() => {
  // Fetch user from session
  fetch(`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/api/auth/session`)
    .then(r => r.json())
    .then(data => {
      if (data?.user) {
        if (data.user.name) setDisplayName(data.user.name)
        if (data.user.image) setAvatar(data.user.image)
      }
    })
    .catch(() => {
      // Fallback to localStorage
      const savedAvatar = localStorage.getItem("user_avatar")
      const savedName = localStorage.getItem("user_name")
      if (savedAvatar) setAvatar(savedAvatar)
      if (savedName) setDisplayName(savedName)
    })

  const logo = localStorage.getItem("site_logo")
  const sName = localStorage.getItem("site_name")
  if (logo) setSiteLogo(logo)
  if (sName) setSiteName(sName)
}, [])
```

Also update the hardcoded "Administrador" label (line 252) to show the role dynamically. Add a `userRole` state:
```typescript
const [userRole, setUserRole] = useState("user")
```

And in the session fetch, add:
```typescript
if (data?.user?.role) setUserRole(data.user.role)
```

Then replace line 252:
```tsx
<p className="text-[10px] text-muted-foreground leading-none mt-0.5">{userRole === "admin" ? "Administrador" : "Usuário"}</p>
```

- [ ] **Step 3: Update profile page to fetch from session and save via API**

In `src/app/(dashboard)/profile/page.tsx`:

1. Remove the mock data import:
```typescript
// DELETE: import { currentUser } from "@/lib/mock/data"
```

2. Add state for loading:
```typescript
const [loading, setLoading] = useState(true)
```

3. Replace the initial state for name/email (lines 43-44):
```typescript
const [name, setName] = useState("")
const [email, setEmail] = useState("")
```

4. Update the useEffect to fetch from session:
```typescript
useEffect(() => {
  fetch(`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/api/auth/session`)
    .then(r => r.json())
    .then(data => {
      if (data?.user) {
        setName(data.user.name || "")
        setEmail(data.user.email || "")
        if (data.user.role) setUserRole(data.user.role)
      }
    })
    .catch(() => {})
    .finally(() => setLoading(false))
}, [])
```

5. Update `handleSaveProfile` to call the API:
```typescript
const handleSaveProfile = async () => {
  if (!name.trim()) {
    toast.error("Nome é obrigatório")
    return
  }
  if (!email.includes("@")) {
    toast.error("Email inválido")
    return
  }

  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/api/user/profile`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email }),
  })

  if (!res.ok) {
    toast.error("Erro ao salvar perfil")
    return
  }

  localStorage.setItem("user_name", name)
  window.dispatchEvent(new Event("storage"))
  toast.success("Perfil atualizado!")
}
```

- [ ] **Step 4: Verify build**

Run: `npm run build 2>&1 | Select-String -Pattern "error|Error|ERROR" -CaseSensitive:$false | Select-Object -First 10`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: fix user identity to use authenticated session data"
```

---

## Task 5: Analytics - Platform Source Tags per Product

**Files:**
- Modify: `src/app/api/analytics/route.ts:39-78`
- Modify: `src/app/(dashboard)/analytics/page.tsx:10-16,151-192`

- [ ] **Step 1: Add clicksByPlatform to analytics API**

In `src/app/api/analytics/route.ts`, update the `topLinks` query to include click platform breakdown. Replace the `topLinks` query (lines 57-68):

```typescript
prisma.link.findMany({
  where: { userId, productName: { not: null }, createdAt: { gte: dateLimit } },
  orderBy: { clicks: { _count: "desc" } },
  take: 5,
  select: {
    id: true,
    productName: true,
    productUrl: true,
    shortCode: true,
    _count: { select: { clicks: true } },
    clicks: {
      select: { platform: true },
      where: { createdAt: { gte: dateLimit } },
    },
  },
}),
```

Then update the `topClickedProducts` mapping (lines 71-78) to include platform breakdown:

```typescript
const topClickedProducts = topLinks
  .filter((l) => l.productName)
  .map((l) => {
    // Aggregate clicks by platform
    const platformCounts: Record<string, number> = {}
    for (const click of l.clicks) {
      const platform = click.platform || "direct"
      platformCounts[platform] = (platformCounts[platform] || 0) + 1
    }
    const clicksByPlatform = Object.entries(platformCounts)
      .map(([platform, count]) => ({ platform, count }))
      .sort((a, b) => b.count - a.count)

    return {
      name: l.productName!,
      productUrl: l.productUrl,
      shortCode: l.shortCode,
      clicks: l._count.clicks,
      clicksByPlatform,
    }
  })
```

- [ ] **Step 2: Update AnalyticsData interface in the page**

In `src/app/(dashboard)/analytics/page.tsx`, update the interface (line 16):

```typescript
topClickedProducts: Array<{
  name: string
  productUrl: string
  shortCode: string
  clicks: number
  clicksByPlatform: Array<{ platform: string; count: number }>
}>
```

- [ ] **Step 3: Render platform tags in the UI**

In `src/app/(dashboard)/analytics/page.tsx`, after the progress bar div (around line 184), add the platform tags:

```tsx
{/* Platform source tags */}
{product.clicksByPlatform && product.clicksByPlatform.length > 0 && (
  <div className="flex flex-wrap gap-1.5 mt-2">
    {product.clicksByPlatform.map((cp) => (
      <span
        key={cp.platform}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-muted/60 border border-border/30"
      >
        <PlatformIcon name={cp.platform} size={10} />
        <span className="capitalize">{platformLabels[cp.platform] || cp.platform}</span>
        <span className="text-muted-foreground">: {cp.count}</span>
      </span>
    ))}
  </div>
)}
```

- [ ] **Step 4: Verify build**

Run: `npm run build 2>&1 | Select-String -Pattern "error|Error|ERROR" -CaseSensitive:$false | Select-Object -First 10`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add platform source tags to top clicked products in analytics"
```

---

## Task 6: War Room - Add Error and Platform Metrics Sections

**Files:**
- Modify: `src/app/(dashboard)/page.tsx:57-101,155-361`

- [ ] **Step 1: Add new queries to the Promise.all**

In `src/app/(dashboard)/page.tsx`, add `recentErrors` and `platformMetrics` to the Promise.all (around line 57):

```typescript
const [
  totalExecutions,
  totalLinks,
  totalClicks,
  recentExecutions,
  platforms,
  recentClicks,
  recentErrors,
  platformMetrics,
] = await Promise.all([
  prisma.execution.count({ where: { userId } }),
  prisma.link.count({ where: { userId } }),
  prisma.linkClick.count({ where: { link: { userId } } }),
  prisma.execution.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 12,
    select: {
      id: true,
      status: true,
      productName: true,
      productImage: true,
      url: true,
      source: true,
      successfulPlatforms: true,
      totalPlatforms: true,
      createdAt: true,
      results: {
        select: { platform: true, status: true }
      }
    },
  }),
  prisma.userPlatform.findMany({
    where: { userId },
    orderBy: { platform: "asc" },
  }),
  prisma.linkClick.findMany({
    where: { link: { userId } },
    orderBy: { createdAt: "desc" },
    take: 8,
    include: {
      link: {
        select: { productName: true, shortCode: true }
      }
    }
  }),
  // NEW: Recent errors
  prisma.error.findMany({
    orderBy: { timestamp: "desc" },
    take: 5,
    select: {
      id: true,
      level: true,
      message: true,
      source: true,
      timestamp: true,
    },
  }),
  // NEW: Platform metrics
  prisma.executionResult.groupBy({
    by: ["platform"],
    where: {
      execution: { userId },
    },
    _count: { status: true },
    orderBy: { _count: { status: "desc" } },
  }),
])
```

- [ ] **Step 2: Update the grid layout from 3 columns to 4**

In `src/app/(dashboard)/page.tsx`, find the grid container (line 156):
```tsx
<div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
```

This stays as `lg:grid-cols-4`. But we need to reposition the columns. Currently:
- Col 1: Fila de Envios (lg:col-span-1)
- Col 2: Distribuidor (lg:col-span-2)
- Col 3: Live clicks (lg:col-span-1)

Change to:
- Col 1: Fila de Envios (lg:col-span-1) — keep as-is
- Col 2: **NEW** Erros + Métricas (lg:col-span-1)
- Col 3: Distribuidor (lg:col-span-1) — reduce from col-span-2
- Col 4: Live clicks (lg:col-span-1) — keep as-is

- [ ] **Step 3: Change Distribuidor from col-span-2 to col-span-1**

Find the central card (line 240):
```tsx
<Card className="lg:col-span-2 shadow-md ...">
```

Change to:
```tsx
<Card className="lg:col-span-1 shadow-md ...">
```

- [ ] **Step 4: Add new Erros + Métricas card before the Distribuidor**

Insert a new Card between the Fila de Envios card and the Distribuidor card:

```tsx
{/* Col 2: Erros Recentes & Métricas por Plataforma */}
<Card className="lg:col-span-1 shadow-md border-border/40 bg-card/45 backdrop-blur-md flex flex-col h-[calc(100vh-290px)] min-h-[500px]">
  <CardContent className="p-4 flex flex-col h-full space-y-4">

    {/* Recent Errors Section */}
    <div className="flex flex-col flex-1 min-h-[200px] space-y-3">
      <div className="flex items-center justify-between border-b border-border/30 pb-2">
        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 text-red-500" />
          Erros Recentes
        </span>
        <span className="text-[10px] font-bold px-2 py-0.5 bg-muted/40 rounded-full text-muted-foreground">
          {recentErrors.length} itens
        </span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
        {recentErrors.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center space-y-1">
            <CheckCircle2 className="w-6 h-6 text-emerald-500/45" />
            <p className="text-xs text-muted-foreground">Sem erros recentes</p>
          </div>
        ) : (
          recentErrors.map((err) => (
            <div
              key={err.id}
              className="flex items-start gap-2 p-2 rounded-xl border border-border/20 bg-muted/5 hover:bg-muted/10 transition-all duration-150"
            >
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-black uppercase text-white shrink-0 ${
                err.level === "critical" ? "bg-red-500" :
                err.level === "error" ? "bg-orange-500" :
                "bg-amber-500"
              }`}>
                {err.level === "critical" ? "!!" : err.level === "error" ? "!" : "W"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold truncate text-foreground leading-tight">
                  {err.message}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[9px] text-muted-foreground">
                    {new Date(err.timestamp).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                  </span>
                  {err.source && (
                    <>
                      <span className="text-[9px] text-muted-foreground/50">•</span>
                      <span className="text-[9px] text-muted-foreground font-medium uppercase">{err.source}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>

    {/* Platform Metrics Section */}
    <div className="flex flex-col min-h-[180px] pt-3 border-t border-border/40 space-y-3">
      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
        <BarChart3 className="w-4 h-4 text-blue-500" />
        Métricas por Plataforma
      </span>

      <div className="grid grid-cols-2 gap-2 text-[10px] overflow-y-auto max-h-[160px] pr-1">
        {platformMetrics.length === 0 ? (
          <p className="text-xs text-muted-foreground col-span-2 text-center py-4">Sem dados</p>
        ) : (
          platformMetrics.map((pm) => {
            const color = getPlatformColor(pm.platform)
            return (
              <div
                key={pm.platform}
                className="flex items-center justify-between p-1.5 rounded-lg border border-border/20 bg-muted/10 dark:bg-muted/5"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span className="font-semibold capitalize text-foreground/80 truncate">
                    {pm.platform.replace("-shorts", "")}
                  </span>
                </div>
                <span className="text-[10px] font-bold text-foreground shrink-0">
                  {pm._count.status}
                </span>
              </div>
            )
          })
        )}
      </div>
    </div>

  </CardContent>
</Card>
```

- [ ] **Step 5: Add missing imports**

In `src/app/(dashboard)/page.tsx`, add `BarChart3` to the lucide-react imports (line 3-26):
```typescript
import { ..., BarChart3 } from "lucide-react"
```

`AlertTriangle` and `CheckCircle2` are already imported.

- [ ] **Step 6: Verify build**

Run: `npm run build 2>&1 | Select-String -Pattern "error|Error|ERROR" -CaseSensitive:$false | Select-Object -First 10`
Expected: No errors

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: add error tracking and platform metrics to War Room"
```

---

## Verification Checklist

After all tasks are complete:

- [ ] Run `npm run build` — should pass with no errors
- [ ] Run `npm run lint` — should pass with no errors
- [ ] Verify legacy page is gone (navigate to `/legacy` — should 404)
- [ ] Verify sidebar shows authenticated user name, not "Rodrigo"
- [ ] Verify profile shows real user data, not mock "Administrador"
- [ ] Verify admin cannot see "Excluir conta" button in profile
- [ ] Verify Analytics shows platform tags under each top product
- [ ] Verify War Room shows errors and platform metrics in new column
- [ ] Verify page subtitles are removed from all headers
