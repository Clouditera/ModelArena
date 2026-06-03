import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'
import { RelayProvider } from '../relay/index'

const BASE_URL = 'https://console.cloudrouter.online/v1'

// 与 RelayProvider 共用同一注入点：Web 端通过 setRelayFetch 注入代理 fetch
type Fetcher = (input: string, init: RequestInit) => Promise<Response>
let _crFetch: Fetcher = (input, init) => fetch(input, init)
export function setCloudRouterFetch(f: Fetcher | null) {
  _crFetch = f ?? ((input, init) => fetch(input, init))
}

export const CLOUDROUTER_MODELS: ModelInfo[] = []

export class CloudRouterProvider implements Provider {
  readonly name = 'cloudrouter'
  private cachedModels: ModelInfo[] | null = null
  private relay: RelayProvider

  constructor(private apiKey: string) {
    this.relay = new RelayProvider(BASE_URL, apiKey)
  }

  async listModelsAsync(): Promise<ModelInfo[]> {
    if (this.cachedModels) return this.cachedModels
    try {
      const res = await _crFetch(`${BASE_URL}/models`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
      })
      if (!res.ok) return []
      const data = await res.json()
      const ids: string[] = (data.data ?? []).map((m: { id: string }) => m.id)
      this.cachedModels = ids.map(id => {
        const { vendor, color, glyph } = inferVendorMeta(id)
        return { id, name: id, provider: 'cloudrouter' as const, vendor, tag: '', ctx: '—', color, glyph }
      })
      return this.cachedModels
    } catch {
      return []
    }
  }

  listModels(): ModelInfo[] { return this.cachedModels ?? [] }
  hasModels(): boolean { return this.cachedModels !== null }

  chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    return this.relay.chat(model, messages, signal)
  }

  chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    return this.relay.chatStream(model, messages, onChunk, signal)
  }
}

function inferVendorMeta(id: string): { vendor: string; color: string; glyph: string } {
  const lower = id.toLowerCase()
  if (lower.startsWith('gpt-') || lower.startsWith('o1') || lower.startsWith('o3') || lower.startsWith('o4'))
    return { vendor: 'OpenAI',      color: '#0f1626', glyph: 'G'  }
  if (lower.startsWith('claude-'))
    return { vendor: 'Anthropic',   color: '#c85c1a', glyph: 'C'  }
  if (lower.startsWith('gemini-'))
    return { vendor: 'Google',      color: '#1a73e8', glyph: 'G'  }
  if (lower.startsWith('deepseek-'))
    return { vendor: 'DeepSeek',    color: '#2b5ce6', glyph: 'D'  }
  if (lower.startsWith('kimi-') || lower.startsWith('moonshot-'))
    return { vendor: 'Moonshot AI', color: '#7c3aed', glyph: 'K'  }
  if (lower.startsWith('glm-') || lower.startsWith('gml-'))
    return { vendor: '智谱 AI',     color: '#0062cc', glyph: 'Z'  }
  if (lower.startsWith('qwen-'))
    return { vendor: '阿里云',      color: '#ff6a00', glyph: 'Q'  }
  if (lower.startsWith('minimax-') || lower.startsWith('abab'))
    return { vendor: 'MiniMax',     color: '#e63946', glyph: 'M'  }
  if (lower.startsWith('mimo-'))
    return { vendor: 'MiMo',        color: '#2d6a4f', glyph: 'Mi' }
  return { vendor: 'CloudRouter',   color: '#6366f1', glyph: 'CR' }
}
