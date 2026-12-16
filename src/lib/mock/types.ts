export interface User {
  id: string
  username: string
  name?: string
  email?: string
  avatar?: string
  role: 'admin' | 'user'
  apiKey: string
  createdAt: string
}

export interface Execution {
  id: string
  url: string
  productName: string | null
  status: 'pending' | 'running' | 'success' | 'partial' | 'failed'
  source: 'manual' | 'hermes' | 'api' | 'scheduler'
  totalPlatforms: number
  successfulPlatforms: number
  errorMessage?: string
  results: ExecutionResult[]
  createdAt: string
  completedAt: string | null
}

export interface ExecutionResult {
  platform: string
  status: 'success' | 'failed' | 'skipped'
  mediaType: 'image' | 'video'
  postId?: string
  errorMessage?: string
}

export interface AffiliateLink {
  id: string
  code: string
  destinationUrl: string
  productName: string | null
  platform: string | null
  clicks: number
  createdAt: string
}

export interface LlmProvider {
  id: string
  name: string
  baseUrl: string
  apiKey: string
  models: string[]
  primaryModel: string
  isPrimary: boolean
}

export interface UserPlatform {
  platformId: string
  enabled: boolean
  config: Record<string, string>
  videoCustom?: {
    enabled: boolean
    overlayPath?: string
    musicEnabled: boolean
    musicFile?: string
  }
  extraFeatures?: Record<string, boolean>
}

export interface Stats {
  totalExecutions: number
  successRate: number
  activePlatforms: number
  todayPosts: number
  totalClicks: number
  totalLinks: number
}
