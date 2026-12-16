# Per-Platform Video Settings Design

## Goal

Move video conversion and music settings from the publish page to per-platform configuration. Each platform independently controls whether to generate video, aspect ratio, background music, overlay, and music-only-if-no-silent behavior.

## Current State

### Publish Page (`src/app/(dashboard)/publish/page.tsx`)
- `convertVideo` toggle (default: true) — stored in localStorage
- `addMusic` toggle (default: false) — stored in localStorage
- `musicFile` selector (random or specific song) — stored in localStorage
- These are sent in the request body to `/api/execute`

### Platforms Page (`src/app/(dashboard)/settings/platforms-page.tsx`)
- `videoCustomEnabled` — UI-only toggle, not used in execution
- `musicEnabled` — used in execution
- `musicFile` — stored but only used as fallback
- `videoAspect` — used in execution
- `overlayImage` — stored but not fully wired
- `customPrompt` — used in execution

### Execute Schema (`src/lib/schemas.ts`)
```typescript
executeSchema = z.object({
  url: z.string().url(),
  platforms: z.array(z.string()).optional(),
  source: z.enum(["manual", "hermes", "api", "scheduler"]).optional(),
  convertVideo: z.boolean().optional().default(true),
  musicFile: z.string().optional(),
})
```

### Execution Flow (`src/app/api/execute/route.ts`)
- `convertVideo` comes from request body
- `musicEnabled` comes from platform config
- `musicFile` comes from request body, falls back to platform config
- `videoAspect` comes from platform config
- `overlayImage` comes from platform config

## Design

### 1. Publish Page Changes

**Remove** from `src/app/(dashboard)/publish/page.tsx`:
- `convertVideo` toggle and state
- `addMusic` toggle and state
- `musicFile` selector and state
- Related `usePersistedState` hooks
- `fetchSongs()` function and `songs` state
- The entire "Opcoes" card section

**Keep**: URL input, platform selector, publish button.

The API request body becomes:
```json
{
  "url": "https://shopee.com.br/product..."
}
```

### 2. Platforms Page Changes

**Rename** `videoCustomEnabled` → `convertVideo` for clarity.

**Per-platform config structure:**
```json
{
  "fields": { /* credentials */ },
  "convertVideo": true,
  "videoAspect": "9:16",
  "musicEnabled": true,
  "musicFile": "random",
  "musicOnlyIfNoSound": false,
  "overlayImage": "",
  "customPrompt": "",
  "storiesEnabled": true
}
```

**UI layout when `convertVideo` is ON:**
```
[✓] Converter imagem em vídeo
    Proporção: [original | 9:16 | 1:1 | 4:5]
    
    [✓] Música de fundo
        Música: [Aleatória | Song1 | Song2 | ...]
        [✓] Só inserir se vídeo não tiver áudio
    
    Imagem de overlay: [selector]
    
    Prompt personalizado: [textarea]
```

**UI layout when `convertVideo` is OFF:**
```
[ ] Converter imagem em vídeo
    
    Prompt personalizado: [textarea]
```

**New field:** `musicOnlyIfNoSound` (boolean, default: false)
- When true: check if source video has audio track before adding music
- Only applies when `musicEnabled` is true AND source has video

### 3. Execute Schema Changes

**Remove** `convertVideo` and `musicFile` from `executeSchema`:
```typescript
executeSchema = z.object({
  url: z.string().url(),
  platforms: z.array(z.string()).optional(),
  source: z.enum(["manual", "hermes", "api", "scheduler"]).optional(),
})
```

### 4. Execution Flow Changes

**File:** `src/app/api/execute/route.ts`

Replace per-execution `convertVideo` with per-platform `convertVideo`:

```typescript
// Before (lines 294-297):
const aspect = (parsedCfg.videoAspect as AspectRatio) || "original"
const hasMusic = !!(parsedCfg.musicEnabled)
const hasOverlay = !!(parsedCfg.overlayImage)

// After:
const convertVideo = parsedCfg.convertVideo === true
const aspect = (parsedCfg.videoAspect as AspectRatio) || "original"
const hasMusic = parsedCfg.musicEnabled === true
const hasOverlay = !!parsedCfg.overlayImage
const musicOnlyIfNoSound = parsedCfg.musicOnlyIfNoSound === true
```

Update `resolvePlatformMedia` call:
```typescript
platformMedia = await resolvePlatformMedia({
  sourceHasVideo, sourceVideoUrl, sourceImageUrl,
  sourceImagePath, sourceImagePaths,
  aspect, hasMusic, hasOverlay,
  convertVideo,    // ← now from platform config, not request body
  tempDir, cache: mediaCache,
})
```

Update music merge logic:
```typescript
// Before: musicFile from request body
const wantMusic = !!(musicFile || hasMusic)

// After: musicFile from platform config
const songId = (parsedCfg.musicFile as string) || ""
const wantMusic = hasMusic && !!songId

// Add musicOnlyIfNoSound check
if (wantMusic && platformMedia.mediaType === "video" && platformMedia.videoPath) {
  if (musicOnlyIfNoSound) {
    const hasAudio = await checkVideoHasAudio(platformMedia.videoPath)
    if (hasAudio) {
      // Skip adding music
      wantMusic = false
    }
  }
}
```

### 5. New Utility: `checkVideoHasAudio`

**File:** `src/lib/video.ts`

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

### 6. Database Migration

No schema migration needed. The `config` column is JSON — new fields are added automatically when saved.

**Backward compatibility:** Existing platform configs without `convertVideo` will default to `false` (safe default — no video generation).

### 7. Platform Config Defaults

Update `defaultPlatformData` in `platforms-page.tsx`:
```typescript
const defaultPlatformData = {
  enabled: false,
  storiesEnabled: true,
  convertVideo: false,        // renamed from videoCustomEnabled
  musicEnabled: false,
  musicFile: "",
  musicOnlyIfNoSound: false,  // new
  overlayImage: "",
  customPrompt: "",
  videoAspect: "original",
  fields: {}
}
```

## Files to Modify

| File | Changes |
|---|---|
| `src/app/(dashboard)/publish/page.tsx` | Remove video/music toggles and state |
| `src/app/(dashboard)/settings/platforms-page.tsx` | Rename `videoCustomEnabled` → `convertVideo`, add `musicOnlyIfNoSound`, restructure UI |
| `src/lib/schemas.ts` | Remove `convertVideo` and `musicFile` from `executeSchema` |
| `src/app/api/execute/route.ts` | Read `convertVideo` from platform config, add `musicOnlyIfNoSound` logic |
| `src/lib/video.ts` | Add `checkVideoHasAudio()` utility |

## Testing

1. **Publish page**: Verify toggles are removed, request body only has `url`
2. **Platforms page**: Verify new UI layout, save/load config correctly
3. **Execution with convertVideo ON**: Video generated from image
4. **Execution with convertVideo OFF**: Image sent directly
5. **Execution with existing video + convertVideo ON**: Video re-aspected + music/overlay applied
6. **musicOnlyIfNoSound=true**: Music skipped for videos with audio
7. **musicOnlyIfNoSound=false**: Music always added when enabled
8. **Hermes integration**: Works without `convertVideo`/`musicFile` in request body
9. **Backward compatibility**: Old configs without `convertVideo` default to false
