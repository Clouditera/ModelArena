import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'glm-5',       name: 'GLM-5',       provider: 'zhipu', vendor: '智谱 AI', tag: '通用旗舰', ctx: '128K', color: '#0062cc', glyph: 'Z' },
  { id: 'glm-5-turbo', name: 'GLM-5 Turbo', provider: 'zhipu', vendor: '智谱 AI', tag: '轻量极速', ctx: '128K', color: '#0062cc', glyph: 'Z' },
  { id: 'glm-5.1',     name: 'GLM-5.1',     provider: 'zhipu', vendor: '智谱 AI', tag: '深度推理', ctx: '128K', color: '#0062cc', glyph: 'Z' },
]

const BASE_URL = 'https://open.bigmodel.cn/api/paas/v4'

export class ZhipuProvider implements Provider {
  readonly name = 'zhipu'
  constructor(private apiKey: string) {}
  listModels(): ModelInfo[] { return PROVIDER_MODELS }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: false }),
      signal,
    })
    const data = await res.json()
    return data.choices?.[0]?.message?.content ?? ''
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: true }),
      signal,
    })
    await readSSE(res, model, onChunk)
  }
}

export async function readSSE(res: Response, modelId: string, onChunk: (c: StreamChunk) => void) {
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    for (const line of decoder.decode(value).split('\n')) {
      if (!line.startsWith('data: ') || line === 'data: [DONE]') continue
      try {
        const chunk = JSON.parse(line.slice(6))
        const delta = chunk.choices?.[0]?.delta?.content ?? ''
        if (delta) onChunk({ modelId, delta, done: false })
      } catch { /* skip */ }
    }
  }
  onChunk({ modelId, delta: '', done: true })
}
