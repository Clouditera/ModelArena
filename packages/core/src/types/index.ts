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
  /** 总结功能配置 */
  summary?: SummaryConfig
  /** 用户认证状态（登录后填充） */
  auth?: AuthState
}

/** 认证状态（access + refresh + 当前用户） */
export interface AuthState {
  accessToken: string
  refreshToken: string
  refreshExpiresAt: string
  user: AuthUser
}

export interface AuthUser {
  id: string
  email: string
  nickname: string | null
  avatarUrl: string | null
  createdAt: string
  emailVerifiedAt: string | null
}

/** 总结范围：latest = 本议题最近一次回答；multi = 收集本议题全部对话 */
export type SummaryScope = 'latest' | 'multi'

/** 总结风格：default = 通用总结；role = 角色定制；judge = 裁决式评分；custom = 用户自定义指令 */
export type SummaryStyle = 'default' | 'role' | 'judge' | 'custom'

export interface SummaryConfig {
  scope: SummaryScope
  style: SummaryStyle
  /** 角色定制风格时使用 */
  role?: {
    identity?: string
    focus?: string
  }
  /** 自定义风格时的自由指令 */
  custom?: string
  /** 裁决式评分维度（未设置时用 DEFAULT_JUDGE_METRICS） */
  judgeMetrics?: JudgeMetric[]
}

/** 单条裁决评分维度 */
export interface JudgeMetric {
  /** 内部唯一 id */
  id: string
  /** 展示名（也用于提示词） */
  name: string
  /** 评分说明，会作为提示词的一部分给模型看 */
  description?: string
  /** 权重（1-10 整数，默认 1，等权） */
  weight?: number
}

export const DEFAULT_JUDGE_METRICS: JudgeMetric[] = [
  { id: 'timeliness',   name: '时效性', description: '回答内容是否引用了最新、时效性强的信息', weight: 1 },
  { id: 'relevance',    name: '相关性', description: '回答是否精准命中用户问题，围绕核心诉求展开', weight: 1 },
  { id: 'completeness', name: '全面性', description: '是否覆盖了问题涉及的主要方面，无明显遗漏', weight: 1 },
]

/** 单个维度的最大权重（也是数字步进器上限） */
export const JUDGE_METRIC_MAX_WEIGHT = 10
/** 裁决维度数量上限 */
export const JUDGE_METRICS_MAX = 8

export const DEFAULT_SUMMARY_CONFIG: SummaryConfig = {
  scope: 'latest',
  style: 'default',
}

/** 单条总结缓存记录 */
export interface SummaryCacheEntry {
  /** 由 panes 内容 + summaryConfig 归一化后哈希得到的 key */
  key: string
  /** 总结正文 */
  text: string
  /** 生成时间戳，仅用于展示/排序，LRU 靠数组顺序 */
  ts: number
}

