import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'
import { readSSE } from '../zhipu/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'qwen-plus', name: 'Qwen Plus', provider: 'qwen', vendor: '阿里云', tag: '均衡能力', ctx: '128K', color: '#ff6a00', glyph: 'Q' },
]

const BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1'

export class QwenProvider implements Provider {
  readonly name = 'qwen'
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
