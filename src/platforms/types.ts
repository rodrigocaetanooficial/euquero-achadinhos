export interface PlatformConfigField {
  key: string
  label: string
  placeholder?: string
  secret?: boolean
  required?: boolean
}

export interface PlatformVideoCustomization {
  supportsOverlay: boolean
  supportsMusic: boolean
}

export interface PublishContent {
  title: string
  price: number
  affiliateLink: string
  shortUrl: string
  imageUrl: string
  hasVideo: boolean
  videoUrl: string
  storyVideoUrl?: string
  intro: string
  beneficios: string
  cta: string
  hashtags: string
}

export interface PublishResult {
  success: boolean
  platform: string
  mediaType: 'image' | 'video'
  postId?: string
  errorMessage?: string
}

export interface PlatformDefinition {
  id: string
  name: string
  color: string
  icon: string
  requiresVideo?: boolean
  configFields: PlatformConfigField[]
  videoCustomization?: PlatformVideoCustomization
  extraFeatures?: {
    id: string
    label: string
    type: 'toggle'
    defaultValue: boolean
  }[]
  publish: (content: PublishContent, config: Record<string, string>) => Promise<PublishResult>
  testConnection: (config: Record<string, string>) => Promise<{ ok: boolean; message: string }>
}
