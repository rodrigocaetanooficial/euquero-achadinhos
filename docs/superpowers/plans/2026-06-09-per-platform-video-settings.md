# Per-Platform Video Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move video conversion and music settings from the publish page to per-platform configuration, with a new `musicOnlyIfNoSound` option.

**Architecture:** Remove `convertVideo` and `musicFile` from the execute request schema. Each platform's `UserPlatform.config` JSON stores its own `convertVideo`, `videoAspect`, `musicEnabled`, `musicFile`, `musicOnlyIfNoSound`, and `overlayImage`. The publish page becomes a simple URL + platform selector. The platforms page gets a reorganized UI with conditional sections.

**Tech Stack:** Next.js, React, Prisma, SQLite, Zod, ffmpeg/ffprobe

---

## File Map

| File | Action | Purpose |
|---|---|---|
| `src/lib/schemas.ts` | Modify | Remove `convertVideo` and `musicFile` from `executeSchema` |
| `src/app/(dashboard)/publish/page.tsx` | Modify | Remove video/music toggles, simplify to URL + platforms |
| `src/app/(dashboard)/settings/platforms-page.tsx` | Modify | Rename `videoCustomEnabled` → `convertVideo`, add `musicOnlyIfNoSound`, restructure UI |
| `src/app/api/execute/route.ts` | Modify | Read `convertVideo` from platform config, add `musicOnlyIfNoSound` logic |
| `src/lib/video.ts` | Modify | Add `checkVideoHasAudio()` utility |

---

### Task 1: Update Execute Schema

**Files:**
- Modify: `src/lib/schemas.ts:3-9`

- [ ] **Step 1: Remove `convertVideo` and `musicFile` from schema**

```typescript
// Before:
export const executeSchema = z.object({
  url: z.string().url(),
  platforms: z.array(z.string()).optional(),
  source: z.enum(["manual", "hermes", "api", "scheduler"]).optional(),
  convertVideo: z.boolean().optional().default(true),
  musicFile: z.string().optional(),
})

// After:
export const executeSchema = z.object({
  url: z.string().url(),
  platforms: z.array(z.string()).optional(),
  source: z.enum(["manual", "hermes", "api", "scheduler"]).optional(),
})
```

- [ ] **Step 2: Verify build passes**

Run: `npx tsc --noEmit`
Expected: No errors related to schema changes

- [ ] **Step 3: Commit**

```bash
git add src/lib/schemas.ts
git commit -m "refactor: remove convertVideo and musicFile from execute schema"
```

---

### Task 2: Simplify Publish Page

**Files:**
- Modify: `src/app/(dashboard)/publish/page.tsx`

- [ ] **Step 1: Remove video/music state and UI**

Remove these state declarations (lines 47-49):
```typescript
const [convertVideo, setConvertVideo] = usePersistedState("pub:convertVideo", true)
const [addMusic, setAddMusic] = usePersistedState("pub:addMusic", false)
const [musicFile, setMusicFile] = usePersistedState<string>("pub:musicFile", "")
```

Remove the `songs` state and `fetchSongs` function (lines 57-72):
```typescript
const [songs, setSongs] = useState<{ storageKey: string; name: string; duration: number }[]>([])
useEffect(() => {
  if (addMusic) {
    fetchSongs()
  }
}, [addMusic])

const fetchSongs = async () => {
  try {
    const res = await fetch("/api/media?type=music")
    const data = await res.json()
    setSongs(data.assets || [])
  } catch { }
}
```

- [ ] **Step 2: Remove video/music from request body**

Find the `handlePublish` function and simplify the request body. Before:
```typescript
const body: Record<string, unknown> = { url: inputUrl, convertVideo }
if (addMusic && musicFile) body.musicFile = musicFile
else if (addMusic) body.musicFile = "random"
```

After:
```typescript
const body: Record<string, unknown> = { url: inputUrl }
```

- [ ] **Step 3: Remove the "Opcoes" card section**

Remove the entire card (lines 234-281) that contains:
- "Converter imagem para视频" switch
- "Adicionar musica ao video" switch
- Music file selector

Keep only: URL input, platform selector, and publish button.

- [ ] **Step 4: Remove unused imports**

Remove `usePersistedState` import if no longer used. Remove any music-related imports.

- [ ] **Step 5: Verify build passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 6: Commit**

```bash
git add src/app/\(dashboard\)/publish/page.tsx
git commit -m "refactor: remove video/music options from publish page"
```

---

### Task 3: Add `checkVideoHasAudio` Utility

**Files:**
- Modify: `src/lib/video.ts`

- [ ] **Step 1: Add the utility function**

Add at the end of the file (before the last closing brace or at module level):

```typescript
export async function checkVideoHasAudio(videoPath: string): Promise<boolean> {
  try {
    const ffprobePath = process.env.FFMPEG_PATH
      ? path.join(path.dirname(process.env.FFMPEG_PATH), 'ffprobe')
      : 'ffprobe'

    const result = execSync(
      `"${ffprobePath}" -v quiet -select_streams a -show_entries stream=codec_type -of csv=p=0 "${videoPath}"`,
      { encoding: 'utf-8', timeout: 10000 }
    )
    return result.trim().includes('audio')
  } catch {
    return false
  }
}
```

Ensure `path` and `execSync` are imported at the top of the file:
```typescript
import path from "path"
import { execSync } from "child_process"
```

- [ ] **Step 2: Verify build passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/lib/video.ts
git commit -m "feat: add checkVideoHasAudio utility for music-only-if-silent feature"
```

---

### Task 4: Update Execution Flow

**Files:**
- Modify: `src/app/api/execute/route.ts`

- [ ] **Step 1: Read `convertVideo` from platform config**

Find where platform config is parsed (around lines 278-297). Replace:

```typescript
// Before:
const aspect = (parsedCfg.videoAspect as AspectRatio) || (platformCfg.videoAspect as AspectRatio) || "original"
const hasMusic = !!(parsedCfg.musicEnabled || platformCfg.musicEnabled)
const hasOverlay = !!(parsedCfg.overlayImage || platformCfg.overlayImage)
const platformCustomPrompt = (parsedCfg.customPrompt as string) || ""

// After:
const convertVideo = parsedCfg.convertVideo === true
const aspect = (parsedCfg.videoAspect as AspectRatio) || "original"
const hasMusic = parsedCfg.musicEnabled === true
const hasOverlay = !!parsedCfg.overlayImage
const musicOnlyIfNoSound = parsedCfg.musicOnlyIfNoSound === true
const platformCustomPrompt = (parsedCfg.customPrompt as string) || ""
```

- [ ] **Step 2: Update `resolvePlatformMedia` call**

Find the call (around line 300-316) and update:

```typescript
// Before:
platformMedia = await resolvePlatformMedia({
  sourceHasVideo, sourceVideoUrl, sourceImageUrl,
  sourceImagePath, sourceImagePaths,
  aspect, hasMusic, hasOverlay,
  convertVideo,    // ← was from request body
  tempDir, cache: mediaCache,
})

// After:
platformMedia = await resolvePlatformMedia({
  sourceHasVideo, sourceVideoUrl, sourceImageUrl,
  sourceImagePath, sourceImagePaths,
  aspect, hasMusic, hasOverlay,
  convertVideo,    // ← now from platform config
  tempDir, cache: mediaCache,
})
```

- [ ] **Step 3: Update music merge logic**

Find the music merge section (around lines 324-343). Replace:

```typescript
// Before:
const wantMusic = !!(musicFile || hasMusic)

// After:
const songId = (parsedCfg.musicFile as string) || ""
const wantMusic = hasMusic && !!songId
```

- [ ] **Step 4: Add `musicOnlyIfNoSound` check**

After the `wantMusic` line, add:

```typescript
// Check if we should skip music because video already has audio
if (wantMusic && musicOnlyIfNoSound && platformMedia.mediaType === "video" && platformMedia.videoPath) {
  const hasAudio = await checkVideoHasAudio(platformMedia.videoPath)
  if (hasAudio) {
    await logError("info", `${platform.name}: skipping music (video has audio)`, up.platform, null, executionId)
    wantMusic = false
  }
}
```

- [ ] **Step 5: Import `checkVideoHasAudio`**

Add to imports at top of file:
```typescript
import { checkVideoHasAudio } from "@/lib/video"
```

- [ ] **Step 6: Remove unused `musicFile` variable**

The `musicFile` variable from destructured request body should be removed. Find:
```typescript
const { url, platforms: targetPlatforms, convertVideo, musicFile } = body
```

Replace with:
```typescript
const { url, platforms: targetPlatforms } = body
```

- [ ] **Step 7: Verify build passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 8: Commit**

```bash
git add src/app/api/execute/route.ts
git commit -m "feat: read video settings from platform config, add musicOnlyIfNoSound"
```

---

### Task 5: Update Platforms Page UI

**Files:**
- Modify: `src/app/(dashboard)/settings/platforms-page.tsx`

- [ ] **Step 1: Rename `videoCustomEnabled` to `convertVideo` in interface**

```typescript
// Before:
interface PlatformData {
  enabled: boolean
  storiesEnabled?: boolean
  videoCustomEnabled: boolean
  musicEnabled: boolean
  musicFile: string
  overlayImage: string
  customPrompt: string
  videoAspect: "original" | "9:16" | "1:1" | "4:5"
  fields: Record<string, string>
}

// After:
interface PlatformData {
  enabled: boolean
  storiesEnabled?: boolean
  convertVideo: boolean
  musicEnabled: boolean
  musicFile: string
  musicOnlyIfNoSound: boolean
  overlayImage: string
  customPrompt: string
  videoAspect: "original" | "9:16" | "1:1" | "4:5"
  fields: Record<string, string>
}
```

- [ ] **Step 2: Update default values**

```typescript
// Before:
const defaultPlatformData: PlatformData = { enabled: false, storiesEnabled: true, videoCustomEnabled: false, musicEnabled: false, musicFile: "", overlayImage: "", customPrompt: "", videoAspect: "original", fields: {} }

// After:
const defaultPlatformData: PlatformData = { enabled: false, storiesEnabled: true, convertVideo: false, musicEnabled: false, musicFile: "", musicOnlyIfNoSound: false, overlayImage: "", customPrompt: "", videoAspect: "original", fields: {} }
```

- [ ] **Step 3: Update config loading (line 59)**

```typescript
// Before:
map[p.platform] = { enabled: p.enabled, storiesEnabled: cfg.storiesEnabled !== false, videoCustomEnabled: cfg.videoCustomEnabled === true, musicEnabled: cfg.musicEnabled === true, musicFile: (cfg.musicFile as string) || "", overlayImage: (cfg.overlayImage as string) || "", customPrompt: (cfg.customPrompt as string) || "", videoAspect: (cfg.videoAspect as PlatformData["videoAspect"]) || "original", fields: (cfg.fields as Record<string, string>) || {} }

// After:
map[p.platform] = { enabled: p.enabled, storiesEnabled: cfg.storiesEnabled !== false, convertVideo: cfg.convertVideo === true, musicEnabled: cfg.musicEnabled === true, musicFile: (cfg.musicFile as string) || "", musicOnlyIfNoSound: cfg.musicOnlyIfNoSound === true, overlayImage: (cfg.overlayImage as string) || "", customPrompt: (cfg.customPrompt as string) || "", videoAspect: (cfg.videoAspect as PlatformData["videoAspect"]) || "original", fields: (cfg.fields as Record<string, string>) || {} }
```

- [ ] **Step 4: Update config saving (line 71)**

```typescript
// Before:
const config = { fields: p.fields, storiesEnabled: p.storiesEnabled, videoCustomEnabled: p.videoCustomEnabled, musicEnabled: p.musicEnabled, musicFile: p.musicFile, overlayImage: p.overlayImage, customPrompt: p.customPrompt, videoAspect: p.videoAspect }

// After:
const config = { fields: p.fields, storiesEnabled: p.storiesEnabled, convertVideo: p.convertVideo, musicEnabled: p.musicEnabled, musicFile: p.musicFile, musicOnlyIfNoSound: p.musicOnlyIfNoSound, overlayImage: p.overlayImage, customPrompt: p.customPrompt, videoAspect: p.videoAspect }
```

- [ ] **Step 5: Update UI controls**

Replace the video settings section (lines 123-150). Before:

```tsx
{/* Video Aspect Ratio */}
<div className="flex items-center justify-between">
  <span className="text-sm font-medium">Proporção do Vídeo</span>
  <Select value={p.videoAspect} onValueChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], videoAspect: v } }))}>
    <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
    <SelectContent>
      <SelectItem value="original">Original</SelectItem>
      <SelectItem value="9:16">9:16</SelectItem>
      <SelectItem value="1:1">1:1</SelectItem>
      <SelectItem value="4:5">4:5</SelectItem>
    </SelectContent>
  </Select>
</div>

{/* Video Custom Toggle */}
<div className="flex items-center justify-between">
  <span className="text-sm font-medium">Personalizar Vídeo</span>
  <Switch checked={p.videoCustomEnabled} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], videoCustomEnabled: v } }))} />
</div>
{p.videoCustomEnabled && (
  <>
    {/* Overlay Image */}
    {/* Background Music */}
  </>
)}
```

After:

```tsx
{/* Convert Video Toggle */}
<div className="flex items-center justify-between">
  <span className="text-sm font-medium">Converter imagem em vídeo</span>
  <Switch checked={p.convertVideo} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], convertVideo: v } }))} />
</div>

{p.convertVideo && (
  <>
    {/* Video Aspect Ratio */}
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium">Proporção do Vídeo</span>
      <Select value={p.videoAspect} onValueChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], videoAspect: v } }))}>
        <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="original">Original</SelectItem>
          <SelectItem value="9:16">9:16</SelectItem>
          <SelectItem value="1:1">1:1</SelectItem>
          <SelectItem value="4:5">4:5</SelectItem>
        </SelectContent>
      </Select>
    </div>

    {/* Background Music */}
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium">Música de fundo</span>
      <Switch checked={p.musicEnabled} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicEnabled: v, musicFile: v ? prev[key].musicFile : "" } }))} />
    </div>

    {p.musicEnabled && (
      <>
        {/* Music File Selector */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Música</span>
          <Select value={p.musicFile || "random"} onValueChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicFile: v === "random" ? "" : v } }))}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="random">Aleatória</SelectItem>
              {songs.map(s => (
                <SelectItem key={s.storageKey} value={s.storageKey}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Music Only If No Sound */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Só inserir se vídeo não tiver áudio</span>
          <Switch checked={p.musicOnlyIfNoSound} onCheckedChange={v => setPlatforms(prev => ({ ...prev, [key]: { ...prev[key], musicOnlyIfNoSound: v } }))} />
        </div>
      </>
    )}

    {/* Overlay Image */}
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium">Imagem de overlay</span>
      {/* Keep existing overlay selector */}
    </div>
  </>
)}
```

- [ ] **Step 6: Add songs state and fetch**

Add near the top of the component:
```typescript
const [songs, setSongs] = useState<{ storageKey: string; name: string; duration: number }[]>([])

useEffect(() => {
  fetch("/api/media?type=music")
    .then(r => r.json())
    .then(data => setSongs(data.assets || []))
    .catch(() => {})
}, [])
```

- [ ] **Step 7: Verify build passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 8: Commit**

```bash
git add src/app/\(dashboard\)/settings/platforms-page.tsx
git commit -m "feat: restructure platform video settings with convertVideo and musicOnlyIfNoSound"
```

---

### Task 6: Integration Test

- [ ] **Step 1: Test publish page sends minimal body**

Open browser, go to publish page, enter URL, click publish. Verify network request body only contains `{ "url": "..." }`.

- [ ] **Step 2: Test platform config save/load**

Go to settings > platforms. Toggle `convertVideo` ON for WhatsApp. Verify:
- Aspect ratio selector appears
- Music toggle appears
- Overlay selector appears
- Save and reload — settings persist

- [ ] **Step 3: Test execution with convertVideo ON**

Set WhatsApp `convertVideo: true`, `videoAspect: "9:16"`. Publish a product with only an image. Verify video is generated in 9:16.

- [ ] **Step 4: Test execution with convertVideo OFF**

Set WhatsApp `convertVideo: false`. Publish a product. Verify image is sent directly.

- [ ] **Step 5: Test musicOnlyIfNoSound**

Set `convertVideo: true`, `musicEnabled: true`, `musicOnlyIfNoSound: true`. Publish a product with video that has audio. Verify music is NOT added.

- [ ] **Step 6: Test backward compatibility**

Create a platform config without `convertVideo` field. Verify it defaults to `false` (no video generation).

- [ ] **Step 7: Final commit**

```bash
git add -A
git commit -m "feat: per-platform video settings complete"
```
