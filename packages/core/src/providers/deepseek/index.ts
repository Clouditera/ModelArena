import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'
import { readSSE } from '../zhipu/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'deepseek-v3.2',    name: 'DeepSeek V3.2',    provider: 'deepseek', vendor: 'DeepSeek', tag: '通用旗舰', ctx: '128K', color: '#2b5ce6', glyph: 'D' },
  { id: 'deepseek-v4-flash', name: 'DeepSeek V4 Flash', provider: 'deepseek', vendor: 'DeepSeek', tag: '极速推理', ctx: '128K', color: '#2b5ce6', glyph: 'D' },
  { id: 'deepseek-v4-pro',  name: 'DeepSeek V4 Pro',  provider: 'deepseek', vendor: 'DeepSeek', tag: '深度推理', ctx: '128K', color: '#2b5ce6', glyph: 'D' },
]

const BASE_URL = 'https://api.deepseek.com/v1'

export class DeepSeekProvider implements Provider {
  readonly name = 'deepseek'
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
