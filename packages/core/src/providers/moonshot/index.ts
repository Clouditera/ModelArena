import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'
import { readSSE } from '../zhipu/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'kimi-k2.5', name: 'Kimi K2.5', provider: 'moonshot', vendor: 'Moonshot AI', tag: '长文专精', ctx: '200K', color: '#7c3aed', glyph: 'K' },
  { id: 'kimi-k2.6', name: 'Kimi K2.6', provider: 'moonshot', vendor: 'Moonshot AI', tag: '旗舰推理', ctx: '200K', color: '#7c3aed', glyph: 'K' },
]

const BASE_URL = 'https://api.moonshot.cn/v1'

export class MoonshotProvider implements Provider {
  readonly name = 'moonshot'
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
