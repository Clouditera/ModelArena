import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

const BASE_URL = 'https://console.cloudrouter.online/v1'

export const CLOUDROUTER_MODELS: ModelInfo[] = []

export class CloudRouterProvider implements Provider {
  readonly name = 'cloudrouter'
  private cachedModels: ModelInfo[] | null = null

  constructor(private apiKey: string) {}

  async listModelsAsync(): Promise<ModelInfo[]> {
    if (this.cachedModels) return this.cachedModels
    try {
      const res = await fetch(`${BASE_URL}/models`, {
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

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: false }),
      signal,
    })
    if (!res.ok) throw new Error(`CloudRouter ${res.status}: ${await res.text()}`)
    const data = await res.json()
    if (data.error) throw new Error(JSON.stringify(data.error))
    return data.choices?.[0]?.message?.content ?? data.choices?.[0]?.text ?? ''
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: true }),
      signal,
    })
    if (!res.ok) throw new Error(`CloudRouter ${res.status}: ${await res.text()}`)

    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let buf = ''
    let hasContent = false

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buf += decoder.decode(value, { stream: true })
      const lines = buf.split('\n'); buf = lines.pop() ?? ''
      for (const line of lines) {
        let dataStr: string | null = null
        if (line.startsWith('data: ')) dataStr = line.slice(6)
        else if (line.startsWith('data:')) dataStr = line.slice(5)
        if (!dataStr || dataStr === '[DONE]') continue
        let chunk: Record<string, unknown>
        try { chunk = JSON.parse(dataStr) } catch { continue }
        if (chunk.error) throw new Error(JSON.stringify(chunk.error))
        type Choice = { delta?: Record<string, unknown>; text?: string }
        const choice = (chunk.choices as Choice[] | undefined)?.[0]
        const delta =
          (choice?.delta?.content as string | null | undefined) ||
          (choice?.delta?.reasoning_content as string | null | undefined) ||
          choice?.text ||
          ''
        if (delta) {
          onChunk({ modelId: model, delta, done: false })
          hasContent = true
        }
      }
    }

    // 若流中无内容，回退非流式请求
    if (!hasContent) {
      const content = await this.chat(model, messages, signal)
      if (content) {
        onChunk({ modelId: model, delta: content, done: false })
      } else {
        throw new Error(`模型 ${model} 未返回任何内容，请检查 CloudRouter 分组是否支持该模型`)
      }
    }

    onChunk({ modelId: model, delta: '', done: true })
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
