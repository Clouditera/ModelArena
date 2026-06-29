export interface Message {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface ModelInfo {
  id: string
  name: string
  provider: ProviderName
  vendor: string
  tag: string
  ctx: string
  color: string
  glyph: string
  /** false = 未配置对应 API Key，显示但置灰不可选 */
  available?: boolean
}

export type ProviderName =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'zhipu'
  | 'deepseek'
  | 'moonshot'
  | 'qwen'
  | 'minimax'
  | 'cloudrouter'
  | 'web'

export interface ModelSession {
  modelId: string
  messages: Message[]
  isStreaming: boolean
  error?: string
}

export interface StreamChunk {
  modelId: string
  delta: string
  done: boolean
  error?: string
}

export interface Conversation {
  id: string
  title: string
  models: string[]
  sessions: ModelSession[]
  layout: 1 | 2 | 3 | 4 | 6
  createdAt: number
  updatedAt: number
}

export type CloudRouterVendor = 'gpt' | 'claude' | 'gemini' | 'glm' | 'kimi' | 'deepseek' | 'minimax'

export interface RelayStationConfig {
  name?: string
  baseUrl?: string
  apiKey?: string
  defaultModels?: string[]
}

export interface AppSettings {
  apiKeys: Partial<Record<ProviderName, string>>
  /** @deprecated 旧版单一 key，兼容保留 */
  cloudRouterKey?: string
  /** 每个厂商独立的 CloudRouter Key */
  cloudRouterKeys?: Partial<Record<CloudRouterVendor, string>>
  defaultModels: string[]
  systemPrompt?: string
  /** Web 直连 Cookie，key 为模型短名如 chatgpt / claude / deepseek / kimi / qwen */
  webCookies?: Partial<Record<string, string>>
  /** 三方中转站配置，兼容 OpenAI Chat Completions 接口 */
  relayBaseUrl?: string
  relayApiKey?: string
  /** 中转站 Key 模式：统一 Key 还是按厂商独立 Key */
  relayKeyMode?: 'single' | 'per-vendor'
  /** 按厂商独立 Key 时，各厂商对应的中转 Key */
  relayVendorKeys?: Partial<Record<ProviderName, string>>
  /** 生效模式：厂商直连 or 三方中转（二选一） */
  keyMode?: 'direct' | 'relay'
  /** 统一 Key 中转模式下，用户手选的默认模型列表（每厂商最多一个） */
  relayDefaultModels?: string[]
  /** 多中转站配置（最多3个），首个与 relayBaseUrl/relayApiKey 同步 */
  relayStations?: RelayStationConfig[]
}
