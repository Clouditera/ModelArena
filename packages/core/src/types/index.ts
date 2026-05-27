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
  layout: 1 | 2 | 4 | 6
  createdAt: number
  updatedAt: number
}

export type CloudRouterVendor = 'gpt' | 'claude' | 'gemini' | 'glm' | 'kimi' | 'deepseek' | 'minimax'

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
}
