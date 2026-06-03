export * from './provider'
export * from './openai/index'
export * from './anthropic/index'
export * from './gemini/index'
export * from './zhipu/index'
export * from './deepseek/index'
export * from './moonshot/index'
export * from './qwen/index'
export * from './minimax/index'
export * from './cloudrouter/index'
export * from './relay/index'
export * from './web/models'
export * from './web/protocol'

import type { AppSettings, CloudRouterVendor, ModelInfo, ProviderName } from '../types/index'
import type { Provider } from './provider'
import { OpenAIProvider } from './openai/index'
import { AnthropicProvider } from './anthropic/index'
import { GeminiProvider } from './gemini/index'
import { ZhipuProvider } from './zhipu/index'
import { DeepSeekProvider } from './deepseek/index'
import { MoonshotProvider } from './moonshot/index'
import { QwenProvider } from './qwen/index'
import { MiniMaxProvider } from './minimax/index'
import { CloudRouterProvider } from './cloudrouter/index'
import { RelayProvider } from './relay/index'
import { WEB_MODELS } from './web/models'

const OPENAI_MODELS: ModelInfo[] = [
  { id: 'gpt-5.5',             name: 'GPT-5.5',             provider: 'openai', vendor: 'OpenAI', tag: '旗舰增强',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.4',             name: 'GPT-5.4',             provider: 'openai', vendor: 'OpenAI', tag: '旗舰多模态', ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.4-mini',        name: 'GPT-5.4 Mini',        provider: 'openai', vendor: 'OpenAI', tag: '轻量极速',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.3-codex',       name: 'GPT-5.3 Codex',       provider: 'openai', vendor: 'OpenAI', tag: '代码专精',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.3-codex-spark', name: 'GPT-5.3 Codex Spark', provider: 'openai', vendor: 'OpenAI', tag: '代码加速',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.2',             name: 'GPT-5.2',             provider: 'openai', vendor: 'OpenAI', tag: '均衡旗舰',   ctx: '128K', color: '#0f1626', glyph: 'G' },
]

const ANTHROPIC_MODELS: ModelInfo[] = [
  { id: 'claude-opus-4-7',          name: 'Claude Opus 4.7',    provider: 'anthropic', vendor: 'Anthropic', tag: '超级旗舰', ctx: '200K', color: '#c85c1a', glyph: 'C' },
  { id: 'claude-opus-4-6',          name: 'Claude Opus 4.6',    provider: 'anthropic', vendor: 'Anthropic', tag: '旗舰推理', ctx: '200K', color: '#c85c1a', glyph: 'C' },
  { id: 'claude-sonnet-4-6',        name: 'Claude Sonnet 4.6',  provider: 'anthropic', vendor: 'Anthropic', tag: '均衡旗舰', ctx: '200K', color: '#c85c1a', glyph: 'C' },
]

const GEMINI_MODELS: ModelInfo[] = [
  { id: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro Preview', provider: 'gemini', vendor: 'Google', tag: '旗舰预览', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash Preview', provider: 'gemini', vendor: 'Google', tag: '极速预览', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-2.5-pro',         name: 'Gemini 2.5 Pro',         provider: 'gemini', vendor: 'Google', tag: '均衡旗舰', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-2.5-flash',       name: 'Gemini 2.5 Flash',       provider: 'gemini', vendor: 'Google', tag: '轻量极速', ctx: '1M', color: '#1a73e8', glyph: 'G' },
]

const DEEPSEEK_MODELS: ModelInfo[] = [
  { id: 'deepseek-v3.2',   name: 'DeepSeek V3.2',   provider: 'deepseek', vendor: 'DeepSeek', tag: '通用旗舰', ctx: '128K', color: '#2b5ce6', glyph: 'D' },
  { id: 'deepseek-v4-flash', name: 'DeepSeek V4 Flash', provider: 'deepseek', vendor: 'DeepSeek', tag: '极速推理', ctx: '128K', color: '#2b5ce6', glyph: 'D' },
  { id: 'deepseek-v4-pro',  name: 'DeepSeek V4 Pro',  provider: 'deepseek', vendor: 'DeepSeek', tag: '深度推理', ctx: '128K', color: '#2b5ce6', glyph: 'D' },
]

const MOONSHOT_MODELS: ModelInfo[] = [
  { id: 'kimi-k2.5', name: 'Kimi K2.5', provider: 'moonshot', vendor: 'Moonshot AI', tag: '长文专精', ctx: '200K', color: '#7c3aed', glyph: 'K' },
  { id: 'kimi-k2.6', name: 'Kimi K2.6', provider: 'moonshot', vendor: 'Moonshot AI', tag: '旗舰推理', ctx: '200K', color: '#7c3aed', glyph: 'K' },
]

const QWEN_MODELS: ModelInfo[] = [
  { id: 'qwen-plus', name: 'Qwen Plus', provider: 'qwen', vendor: '阿里云', tag: '均衡能力', ctx: '128K', color: '#ff6a00', glyph: 'Q' },
]

const ZHIPU_MODELS: ModelInfo[] = [
  { id: 'glm-5',       name: 'GLM-5',       provider: 'zhipu', vendor: '智谱 AI', tag: '通用旗舰', ctx: '128K', color: '#0062cc', glyph: 'Z' },
  { id: 'glm-5-turbo', name: 'GLM-5 Turbo', provider: 'zhipu', vendor: '智谱 AI', tag: '轻量极速', ctx: '128K', color: '#0062cc', glyph: 'Z' },
  { id: 'glm-5.1',     name: 'GLM-5.1',     provider: 'zhipu', vendor: '智谱 AI', tag: '深度推理', ctx: '128K', color: '#0062cc', glyph: 'Z' },
]

const MINIMAX_MODELS: ModelInfo[] = [
  { id: 'minimax-m2.5', name: 'MiniMax M2.5', provider: 'minimax', vendor: 'MiniMax', tag: '均衡能力', ctx: '128K', color: '#e63946', glyph: 'M' },
  { id: 'minimax-m2.7', name: 'MiniMax M2.7', provider: 'minimax', vendor: 'MiniMax', tag: '创意写作', ctx: '128K', color: '#e63946', glyph: 'M' },
]

const MIMO_MODELS: ModelInfo[] = [
  { id: 'mimo-v2-pro', name: 'MiMo V2 Pro', provider: 'cloudrouter', vendor: 'MiMo', tag: '通用旗舰', ctx: '128K', color: '#2d6a4f', glyph: 'Mi' },
  { id: 'mimo-omni',   name: 'MiMo Omni',   provider: 'cloudrouter', vendor: 'MiMo', tag: '全模态',   ctx: '128K', color: '#2d6a4f', glyph: 'Mi' },
  { id: 'mimo-flash',  name: 'MiMo Flash',  provider: 'cloudrouter', vendor: 'MiMo', tag: '轻量极速', ctx: '128K', color: '#2d6a4f', glyph: 'Mi' },
]

const STATIC_API_MODELS: ModelInfo[] = [
  ...OPENAI_MODELS,
  ...ANTHROPIC_MODELS,
  ...GEMINI_MODELS,
  ...DEEPSEEK_MODELS,
  ...MOONSHOT_MODELS,
  ...QWEN_MODELS,
  ...ZHIPU_MODELS,
  ...MINIMAX_MODELS,
  ...MIMO_MODELS,
]

// webProvider 仅在扩展环境中可用，通过外部注入
let _webProvider: Provider | null = null
export function registerWebProvider(p: Provider) { _webProvider = p }

// 每个 CR 厂商独立缓存 provider 实例
const _crProviders = new Map<CloudRouterVendor, CloudRouterProvider>()
const _crKeys = new Map<CloudRouterVendor, string>()

// 获取（或创建）指定厂商的 CR provider
function getCrProvider(vendor: CloudRouterVendor, key: string): CloudRouterProvider {
  const cached = _crProviders.get(vendor)
  if (cached && _crKeys.get(vendor) === key) return cached
  const p = new CloudRouterProvider(key)
  _crProviders.set(vendor, p)
  _crKeys.set(vendor, key)
  return p
}

// 所有已配置的 CR vendor key 是否至少有一个已加载模型列表
export function isCrModelsCached(): boolean {
  for (const p of _crProviders.values()) {
    if (p.hasModels()) return true
  }
  return false
}

// 前缀 → (直连 provider name, CR vendor)
type PrefixEntry = { direct: string | null; cr: CloudRouterVendor | null }
const PREFIX_MAP: [string, PrefixEntry][] = [
  ['gpt-',      { direct: 'openai',    cr: 'gpt'      }],
  ['o1',        { direct: 'openai',    cr: 'gpt'      }],
  ['o3',        { direct: 'openai',    cr: 'gpt'      }],
  ['o4',        { direct: 'openai',    cr: 'gpt'      }],
  ['claude-',   { direct: 'anthropic', cr: 'claude'   }],
  ['gemini-',   { direct: 'gemini',    cr: 'gemini'   }],
  ['glm-',      { direct: 'zhipu',     cr: 'glm'      }],
  ['gml-',      { direct: 'zhipu',     cr: 'glm'      }],  // 兼容 CR 返回的 gml- 前缀
  ['deepseek-', { direct: 'deepseek',  cr: 'deepseek' }],
  ['moonshot-', { direct: 'moonshot',  cr: 'kimi'     }],
  ['kimi-',     { direct: 'moonshot',  cr: 'kimi'     }],
  ['qwen-',     { direct: 'qwen',      cr: null       }],
  ['minimax-',  { direct: 'minimax',    cr: 'minimax'  }],
  ['abab',      { direct: null,         cr: 'minimax'  }],
  // mimo- 无专属 CR vendor，走通用兜底逻辑
]

function isGeminiNativeHost(url: string): boolean {
  return url.includes('cloudrouter') || url.includes('generativelanguage.googleapis.com') || url.includes('aiplatform.googleapis.com')
}

export function buildRegistry(settings: AppSettings): Map<string, Provider> {
  const registry = new Map<string, Provider>()
  const { apiKeys, cloudRouterKeys } = settings
  const mode = settings.keyMode ?? 'direct'

  if (mode === 'direct') {
    if (apiKeys?.openai)    registry.set('openai',    new OpenAIProvider(apiKeys.openai))
    if (apiKeys?.anthropic) registry.set('anthropic', new AnthropicProvider(apiKeys.anthropic))
    if (apiKeys?.gemini)    registry.set('gemini',    new GeminiProvider(apiKeys.gemini))
    if (apiKeys?.zhipu)     registry.set('zhipu',     new ZhipuProvider(apiKeys.zhipu))
    if (apiKeys?.deepseek)  registry.set('deepseek',  new DeepSeekProvider(apiKeys.deepseek))
    if (apiKeys?.moonshot)  registry.set('moonshot',  new MoonshotProvider(apiKeys.moonshot))
    if (apiKeys?.qwen)      registry.set('qwen',      new QwenProvider(apiKeys.qwen))
    if (apiKeys?.minimax)   registry.set('minimax',   new MiniMaxProvider(apiKeys.minimax))

    const vendors: CloudRouterVendor[] = ['gpt', 'claude', 'gemini', 'glm', 'kimi', 'deepseek', 'minimax']
    for (const vendor of vendors) {
      const key = cloudRouterKeys?.[vendor]
      if (key) registry.set(`cr:${vendor}`, getCrProvider(vendor, key))
    }
  } else {
    // relay 模式
    const baseUrl = settings.relayBaseUrl
    if (settings.relayKeyMode === 'per-vendor') {
      const providerToCrVendor: Partial<Record<ProviderName, CloudRouterVendor>> = {
        openai: 'gpt', anthropic: 'claude', gemini: 'gemini',
        zhipu: 'glm', moonshot: 'kimi', deepseek: 'deepseek', minimax: 'minimax',
      }
      const relayVendors: ProviderName[] = ['openai', 'anthropic', 'gemini', 'zhipu', 'deepseek', 'moonshot', 'qwen', 'minimax']
      for (const vendor of relayVendors) {
        const crVendor = providerToCrVendor[vendor]
        const key = settings.relayVendorKeys?.[vendor]
          ?? (crVendor ? settings.cloudRouterKeys?.[crVendor] : undefined)
        if (!key) continue
        // cr- key 始终走 CloudRouterProvider（它内置正确的 API 地址）
        // 只有非 cr- key 才使用用户配置的 base URL
        if (key.startsWith('cr-')) {
          registry.set(`relay:${vendor}`, new CloudRouterProvider(key))
        } else if (baseUrl) {
          registry.set(`relay:${vendor}`, new RelayProvider(baseUrl, key))
        }
      }
    } else {
      // 统一 Key 模式：优先读 relayStations，向后兼容单站点旧字段
      const stations = settings.relayStations?.length
        ? settings.relayStations
        : settings.relayApiKey
          ? [{ baseUrl: settings.relayBaseUrl, apiKey: settings.relayApiKey }]
          : []
      stations.forEach((station, i) => {
        const key = station.apiKey ?? ''
        const url = station.baseUrl ?? ''
        if (!key) return
        let provider: Provider
        if (key.startsWith('cr-')) {
          provider = new CloudRouterProvider(key)
        } else if (url) {
          provider = new RelayProvider(url, key)
        } else return
        registry.set(`relay:${i}`, provider)
        if (i === 0) registry.set('relay', provider)
        // CloudRouter 或 Google 原生地址：额外注册 GeminiProvider 走原生 /v1beta 格式
        if (isGeminiNativeHost(url)) {
          const geminiBase = url.replace(/\/v1(beta)?\/?$/, '')
          registry.set(`relay:gemini:${i}`, new GeminiProvider(key, geminiBase))
        }
      })
    }
  }

  if (_webProvider) registry.set('web', _webProvider)
  return registry
}

export async function listAvailableModelsAsync(settings: AppSettings, includeWebModels = false): Promise<ModelInfo[]> {
  const { apiKeys, cloudRouterKeys } = settings
  const mode = settings.keyMode ?? 'direct'

  const configuredDirect = new Set<string>()

  if (mode === 'relay') {
    // relay 模式：有配置的厂商才可用
    if (settings.relayKeyMode === 'per-vendor') {
      const providerToCrVendor: Partial<Record<string, CloudRouterVendor>> = {
        openai: 'gpt', anthropic: 'claude', gemini: 'gemini',
        zhipu: 'glm', moonshot: 'kimi', deepseek: 'deepseek', minimax: 'minimax',
      }
      const vendorToProvider: Partial<Record<string, string>> = {
        openai: 'openai', anthropic: 'anthropic', gemini: 'gemini',
        zhipu: 'zhipu', deepseek: 'deepseek', moonshot: 'moonshot',
        qwen: 'qwen', minimax: 'minimax',
      }
      for (const [vendor, provName] of Object.entries(vendorToProvider)) {
        const crVendor = providerToCrVendor[vendor]
        const key = settings.relayVendorKeys?.[vendor as ProviderName]
          ?? (crVendor ? settings.cloudRouterKeys?.[crVendor] : undefined)
        if (key) configuredDirect.add(provName!)
      }
    } else if (settings.relayApiKey || settings.relayStations?.some(s => s.apiKey)) {
      // 统一 Key 模式：只要有任意渠道配置了 key，所有模型视为可用
      ;['openai', 'anthropic', 'gemini', 'zhipu', 'deepseek', 'moonshot', 'qwen', 'minimax', 'cloudrouter'].forEach(p => configuredDirect.add(p))
    }
  } else {
    if (apiKeys?.openai)    configuredDirect.add('openai')
    if (apiKeys?.anthropic) configuredDirect.add('anthropic')
    if (apiKeys?.gemini)    configuredDirect.add('gemini')
    if (apiKeys?.zhipu)     configuredDirect.add('zhipu')
    if (apiKeys?.deepseek)  configuredDirect.add('deepseek')
    if (apiKeys?.moonshot)  configuredDirect.add('moonshot')
    if (apiKeys?.qwen)      configuredDirect.add('qwen')
    if (apiKeys?.minimax)   configuredDirect.add('minimax')

    const crVendorToProvider: Partial<Record<CloudRouterVendor, string>> = {
      gpt: 'openai', claude: 'anthropic', gemini: 'gemini',
      glm: 'zhipu', kimi: 'moonshot', deepseek: 'deepseek',
      minimax: 'minimax',
    }
    if (cloudRouterKeys) {
      for (const [vendor, key] of Object.entries(cloudRouterKeys) as [CloudRouterVendor, string][]) {
        if (key && crVendorToProvider[vendor]) configuredDirect.add(crVendorToProvider[vendor]!)
      }
    }

    const hasAnyCrKey = cloudRouterKeys && Object.values(cloudRouterKeys).some(k => !!k)
    if (hasAnyCrKey) configuredDirect.add('cloudrouter')
  }

  // 并行拉取 CR 模型列表（direct 模式：各厂商 CR key；relay+CR 模式：统一 key 或按厂商 key）
  const crModels: ModelInfo[] = []
  // 在 relay+CR 模式下，哪些 provider 的流量实际走 CloudRouter（用于静态模型 ID 校验）
  const crBackedProviders = new Set<string>()

  if (mode === 'direct') {
    const vendors: CloudRouterVendor[] = ['gpt', 'claude', 'gemini', 'glm', 'kimi', 'deepseek', 'minimax']
    await Promise.allSettled(
      vendors.map(async vendor => {
        const key = cloudRouterKeys?.[vendor]
        if (!key) return
        const provider = getCrProvider(vendor, key)
        const models = await provider.listModelsAsync()
        crModels.push(...models)
      })
    )
  } else if (mode === 'relay') {
    if (settings.relayKeyMode === 'per-vendor') {
      const provToCrVendor: Partial<Record<ProviderName, CloudRouterVendor>> = {
        openai: 'gpt', anthropic: 'claude', gemini: 'gemini',
        zhipu: 'glm', moonshot: 'kimi', deepseek: 'deepseek', minimax: 'minimax',
      }
      const relayVendors: ProviderName[] = ['openai', 'anthropic', 'gemini', 'zhipu', 'deepseek', 'moonshot', 'minimax']
      await Promise.allSettled(relayVendors.map(async vendor => {
        const crVendor = provToCrVendor[vendor]
        const key = settings.relayVendorKeys?.[vendor]
          ?? (crVendor ? settings.cloudRouterKeys?.[crVendor] : undefined)
        if (!key || !key.startsWith('cr-')) return
        crBackedProviders.add(vendor)
        const tempProvider = new CloudRouterProvider(key)
        const models = await tempProvider.listModelsAsync()
        crModels.push(...models)
      }))
    } else if (settings.relayApiKey) {
      const key = settings.relayApiKey
      if (key.startsWith('cr-')) {
        ;['openai', 'anthropic', 'gemini', 'zhipu', 'deepseek', 'moonshot', 'qwen', 'minimax', 'cloudrouter']
          .forEach(p => crBackedProviders.add(p))
        const tempProvider = new CloudRouterProvider(key)
        const models = await tempProvider.listModelsAsync()
        crModels.push(...models)
      }
    }
  }

  // 若拿到 CR 真实模型列表，静态模型中走 CR 的 provider 只有 ID 匹配才可用
  const crIds = crModels.length > 0 ? new Set(crModels.map(m => m.id)) : null

  const staticModels = STATIC_API_MODELS.map(m => {
    const base = configuredDirect.has(m.provider)
    const available = base && (crIds === null || !crBackedProviders.has(m.provider) || crIds.has(m.id))
    return { ...m, available }
  })

  const directIds = new Set(staticModels.filter(m => m.available).map(m => m.id))
  const crAvailable = crModels
    .filter(m => !directIds.has(m.id))
    .map(m => ({ ...m, available: true }))

  const result = [...crAvailable, ...staticModels]

  if (_webProvider || includeWebModels) {
    const existingIds = new Set(result.map(m => m.id))
    WEB_MODELS.forEach(m => { if (!existingIds.has(m.id)) result.push({ ...m, available: m.available !== false }) })
  }

  return result
}

// 同步版本：仅用于初始化占位，不含 CR 动态模型
export function listAvailableModels(settings: AppSettings, includeWebModels = false): ModelInfo[] {
  const { apiKeys, cloudRouterKeys } = settings
  const mode = settings.keyMode ?? 'direct'

  const configuredDirect = new Set<string>()

  if (mode === 'relay') {
    if (settings.relayKeyMode === 'per-vendor') {
      // 按厂商独立 Key：只有配置了 key 的厂商才可用
      const providerToCrVendor: Partial<Record<ProviderName, CloudRouterVendor>> = {
        openai: 'gpt', anthropic: 'claude', gemini: 'gemini',
        zhipu: 'glm', moonshot: 'kimi', deepseek: 'deepseek', minimax: 'minimax',
      }
      const relayVendors: ProviderName[] = ['openai', 'anthropic', 'gemini', 'zhipu', 'deepseek', 'moonshot', 'qwen', 'minimax']
      for (const vendor of relayVendors) {
        const crVendor = providerToCrVendor[vendor]
        const key = settings.relayVendorKeys?.[vendor]
          ?? (crVendor ? cloudRouterKeys?.[crVendor] : undefined)
        if (key) configuredDirect.add(vendor)
      }
    } else if (settings.relayApiKey || settings.relayStations?.some(s => s.apiKey)) {
      // 统一 Key：所有模型视为可用
      ;['openai', 'anthropic', 'gemini', 'zhipu', 'deepseek', 'moonshot', 'qwen', 'minimax', 'cloudrouter'].forEach(p => configuredDirect.add(p))
    }
  } else {
    if (apiKeys?.openai)    configuredDirect.add('openai')
    if (apiKeys?.anthropic) configuredDirect.add('anthropic')
    if (apiKeys?.gemini)    configuredDirect.add('gemini')
    if (apiKeys?.zhipu)     configuredDirect.add('zhipu')
    if (apiKeys?.deepseek)  configuredDirect.add('deepseek')
    if (apiKeys?.moonshot)  configuredDirect.add('moonshot')
    if (apiKeys?.qwen)      configuredDirect.add('qwen')
    if (apiKeys?.minimax)   configuredDirect.add('minimax')

    const crVendorToProvider: Partial<Record<CloudRouterVendor, string>> = {
      gpt: 'openai', claude: 'anthropic', gemini: 'gemini',
      glm: 'zhipu', kimi: 'moonshot', deepseek: 'deepseek',
      minimax: 'minimax',
    }
    if (cloudRouterKeys) {
      for (const [vendor, key] of Object.entries(cloudRouterKeys) as [CloudRouterVendor, string][]) {
        if (key && crVendorToProvider[vendor]) configuredDirect.add(crVendorToProvider[vendor]!)
      }
    }

    const hasAnyCrKey = cloudRouterKeys && Object.values(cloudRouterKeys).some(k => !!k)
    if (hasAnyCrKey) configuredDirect.add('cloudrouter')
  }

  const result = STATIC_API_MODELS.map(m => ({ ...m, available: configuredDirect.has(m.provider) }))

  if (_webProvider || includeWebModels) {
    const ids = new Set(result.map(m => m.id))
    WEB_MODELS.forEach(m => { if (!ids.has(m.id)) result.push({ ...m, available: m.available !== false }) })
  }
  return result
}

// 根据 modelId 找到对应的 provider 和真实 model id
export function resolveProvider(
  modelId: string,
  registry: Map<string, Provider>,
  settings: AppSettings
): { provider: Provider; resolvedModelId: string } | null {
  if (modelId.startsWith('web:')) {
    const p = registry.get('web')
    return p ? { provider: p, resolvedModelId: modelId } : null
  }

  // relay 模式：所有非 web 模型直接走中转
  if (settings.keyMode === 'relay') {
    if (settings.relayKeyMode === 'per-vendor') {
      // 按前缀找到厂商，再找对应的 relay provider
      const resolvedId = modelId.includes('/') ? modelId.split('/').slice(1).join('/') : modelId
      for (const [prefix, { direct }] of PREFIX_MAP) {
        if (resolvedId.toLowerCase().startsWith(prefix) && direct) {
          const p = registry.get(`relay:${direct}`)
          if (p) return { provider: p, resolvedModelId: resolvedId }
          // 找到了前缀匹配但该厂商 key 未配置，不跨厂商兜底，直接返回 null
          return null
        }
      }
      return null
    }
    // 统一 Key：先按各站 defaultModels 匹配，再回落首个站点
    // 按 defaultModels 精确匹配
    const stations = settings.relayStations ?? []
    for (let i = 0; i < stations.length; i++) {
      if (stations[i].defaultModels?.includes(modelId)) {
        // Gemini 模型优先走该站的原生 GeminiProvider（若该站支持）
        if (modelId.startsWith('gemini-')) {
          const gp = registry.get(`relay:gemini:${i}`)
          if (gp) return { provider: gp, resolvedModelId: modelId }
        }
        const p = registry.get(`relay:${i}`)
        return p ? { provider: p, resolvedModelId: modelId } : null
      }
    }
    // 无 defaultModels 的渠道作为兜底（catch-all）
    for (let i = 0; i < stations.length; i++) {
      if (!stations[i].defaultModels?.length) {
        if (modelId.startsWith('gemini-')) {
          const gp = registry.get(`relay:gemini:${i}`)
          if (gp) return { provider: gp, resolvedModelId: modelId }
        }
        const p = registry.get(`relay:${i}`)
        if (p) return { provider: p, resolvedModelId: modelId }
      }
    }
    return null
  }

  // 兼容旧格式 "vendor/model"（如 openai/gpt-4o）
  const resolvedId = modelId.includes('/') && !modelId.startsWith('web:')
    ? modelId.split('/').slice(1).join('/')
    : modelId

  for (const [prefix, { direct, cr }] of PREFIX_MAP) {
    if (resolvedId.toLowerCase().startsWith(prefix)) {
      if (direct) {
        const directProvider = registry.get(direct)
        if (directProvider) return { provider: directProvider, resolvedModelId: resolvedId }
      }
      if (cr) {
        const crProvider = registry.get(`cr:${cr}`)
        if (crProvider) return { provider: crProvider, resolvedModelId: resolvedId }
      }
      return null
    }
  }

  // 未匹配前缀：尝试所有 CR vendor providers 作为兜底
  const vendors: CloudRouterVendor[] = ['gpt', 'claude', 'gemini', 'glm', 'kimi', 'deepseek', 'minimax']
  for (const vendor of vendors) {
    const p = registry.get(`cr:${vendor}`)
    if (p) return { provider: p, resolvedModelId: resolvedId }
  }

  return null
}
