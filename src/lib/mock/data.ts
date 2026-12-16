import type { User, Execution, AffiliateLink, LlmProvider, UserPlatform, Stats } from './types'

export const currentUser: User = {
  id: 'usr_01',
  username: 'admin',
  name: 'Administrador',
  email: 'admin@shopee-publisher.com',
  avatar: '',
  role: 'admin',
  apiKey: 'spk_live_a1b2c3d4e5f6g7h8',
  createdAt: '2025-01-15T10:00:00Z',
}

export const mockStats: Stats = {
  totalExecutions: 347,
  successRate: 92,
  activePlatforms: 4,
  todayPosts: 12,
  totalClicks: 1842,
  totalLinks: 89,
}

export const mockExecutions: Execution[] = [
  {
    id: 'exec_001',
    url: 'https://shopee.com.br/produto-123',
    productName: 'Fone Bluetooth TWS Airdots Pro',
    status: 'success',
    source: 'manual',
    totalPlatforms: 4,
    successfulPlatforms: 4,
    results: [
      { platform: 'whatsapp', status: 'success', mediaType: 'video' },
      { platform: 'facebook', status: 'success', mediaType: 'video' },
      { platform: 'instagram', status: 'success', mediaType: 'video', postId: 'ig_1789' },
      { platform: 'telegram', status: 'success', mediaType: 'video' },
    ],
    createdAt: '2025-06-05T14:32:00Z',
    completedAt: '2025-06-05T14:33:45Z',
  },
  {
    id: 'exec_002',
    url: 'https://shopee.com.br/produto-456',
    productName: 'Smartwatch Esportivo IP68',
    status: 'partial',
    source: 'hermes',
    totalPlatforms: 4,
    successfulPlatforms: 3,
    errorMessage: 'facebook: Token expirado',
    results: [
      { platform: 'whatsapp', status: 'success', mediaType: 'video' },
      { platform: 'facebook', status: 'failed', mediaType: 'image', errorMessage: 'Token expirado' },
      { platform: 'instagram', status: 'success', mediaType: 'video', postId: 'ig_1790' },
      { platform: 'telegram', status: 'success', mediaType: 'video' },
    ],
    createdAt: '2025-06-05T13:15:00Z',
    completedAt: '2025-06-05T13:17:20Z',
  },
  {
    id: 'exec_003',
    url: 'https://shopee.com.br/produto-789',
    productName: 'Cadeira Gamer RGB LED',
    status: 'success',
    source: 'manual',
    totalPlatforms: 3,
    successfulPlatforms: 3,
    results: [
      { platform: 'whatsapp', status: 'success', mediaType: 'image' },
      { platform: 'instagram', status: 'success', mediaType: 'image', postId: 'ig_1791' },
      { platform: 'telegram', status: 'success', mediaType: 'image' },
    ],
    createdAt: '2025-06-05T11:45:00Z',
    completedAt: '2025-06-05T11:46:30Z',
  },
  {
    id: 'exec_004',
    url: 'https://shopee.com.br/produto-101',
    productName: 'Teclado Mecânico RGB 60%',
    status: 'failed',
    source: 'api',
    totalPlatforms: 4,
    successfulPlatforms: 0,
    errorMessage: 'Shopee API: produto não encontrado',
    results: [],
    createdAt: '2025-06-05T10:00:00Z',
    completedAt: '2025-06-05T10:00:15Z',
  },
  {
    id: 'exec_005',
    url: 'https://shopee.com.br/produto-202',
    productName: 'Caixa de Som JBL Portátil',
    status: 'success',
    source: 'hermes',
    totalPlatforms: 4,
    successfulPlatforms: 4,
    results: [
      { platform: 'whatsapp', status: 'success', mediaType: 'video' },
      { platform: 'facebook', status: 'success', mediaType: 'video' },
      { platform: 'instagram', status: 'success', mediaType: 'video', postId: 'ig_1792' },
      { platform: 'telegram', status: 'success', mediaType: 'video' },
    ],
    createdAt: '2025-06-04T22:10:00Z',
    completedAt: '2025-06-04T22:12:00Z',
  },
]

export const mockLinks: AffiliateLink[] = [
  { id: 'lnk_01', code: 'A3K9XM', destinationUrl: 'https://shopee.com.br/produto-123', productName: 'Fone Bluetooth TWS', platform: 'whatsapp', clicks: 234, createdAt: '2025-06-05T14:32:00Z' },
  { id: 'lnk_02', code: 'B7P2RN', destinationUrl: 'https://shopee.com.br/produto-123', productName: 'Fone Bluetooth TWS', platform: 'instagram', clicks: 189, createdAt: '2025-06-05T14:32:00Z' },
  { id: 'lnk_03', code: 'C4W8TQ', destinationUrl: 'https://shopee.com.br/produto-456', productName: 'Smartwatch Esportivo', platform: 'telegram', clicks: 156, createdAt: '2025-06-05T13:15:00Z' },
  { id: 'lnk_04', code: 'D1F5JV', destinationUrl: 'https://shopee.com.br/produto-789', productName: 'Cadeira Gamer RGB', platform: 'whatsapp', clicks: 98, createdAt: '2025-06-05T11:45:00Z' },
  { id: 'lnk_05', code: 'E6H2LZ', destinationUrl: 'https://shopee.com.br/produto-202', productName: 'Caixa de Som JBL', platform: 'facebook', clicks: 312, createdAt: '2025-06-04T22:10:00Z' },
]

export const mockLlmProviders: LlmProvider[] = [
  {
    id: 'llm_01',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: 'sk-or-***masked***',
    models: ['google/gemini-2.0-flash-001', 'anthropic/claude-sonnet-4', 'openai/gpt-4o-mini'],
    primaryModel: 'google/gemini-2.0-flash-001',
    isPrimary: true,
  },
  {
    id: 'llm_02',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKey: 'gsk_***masked***',
    models: ['llama-3.3-70b-versatile', 'mixtral-8x7b-32768'],
    primaryModel: 'llama-3.3-70b-versatile',
    isPrimary: false,
  },
]

export const mockUserPlatforms: UserPlatform[] = [
  {
    platformId: 'whatsapp',
    enabled: true,
    config: { api_key: '***masked***', api_url: 'http://localhost:8080', instance: 'euquero', group_id: '120363xxx@g.us' },
    videoCustom: { enabled: true, musicEnabled: true, musicFile: 'funk-beat.mp3' },
  },
  {
    platformId: 'facebook',
    enabled: true,
    config: { access_token: '***masked***', page_id: '123456789' },
    videoCustom: { enabled: false, musicEnabled: false },
  },
  {
    platformId: 'instagram',
    enabled: true,
    config: { access_token: '***masked***', ig_user_id: '178414xxx', app_secret: '***masked***' },
    videoCustom: { enabled: true, overlayPath: '/overlays/logo.png', musicEnabled: true },
    extraFeatures: { stories_enabled: true, auto_reply: true },
  },
  {
    platformId: 'telegram',
    enabled: true,
    config: { bot_token: '***masked***', chat_id: '@meucanal' },
    videoCustom: { enabled: false, musicEnabled: false },
  },
  {
    platformId: 'tiktok',
    enabled: false,
    config: { access_token: '', client_key: '', client_secret: '' },
  },
  {
    platformId: 'pinterest',
    enabled: false,
    config: { access_token: '', board_id: '' },
  },
  {
    platformId: 'youtube-shorts',
    enabled: false,
    config: { access_token: '', refresh_token: '', client_id: '', client_secret: '' },
  },
]

export const mockUsers: User[] = [
  currentUser,
  { id: 'usr_02', username: 'maria', role: 'user', apiKey: 'spk_live_x9y8z7w6', createdAt: '2025-03-20T08:00:00Z' },
  { id: 'usr_03', username: 'joao', role: 'user', apiKey: 'spk_live_m3n4o5p6', createdAt: '2025-04-10T12:00:00Z' },
]
