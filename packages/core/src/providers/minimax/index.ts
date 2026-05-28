import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'
import { readSSE } from '../zhipu/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'minimax-m2.1', name: 'MiniMax M2.1', provider: 'minimax', vendor: 'MiniMax', tag: '通用旗舰', ctx: '128K', color: '#e63946', glyph: 'M' },
  { id: 'minimax-m2.5', name: 'MiniMax M2.5', provider: 'minimax', vendor: 'MiniMax', tag: '均衡能力', ctx: '128K', color: '#e63946', glyph: 'M' },
  { id: 'minimax-m2.7', name: 'MiniMax M2.7', provider: 'minimax', vendor: 'MiniMax', tag: '创意写作', ctx: '128K', color: '#e63946', glyph: 'M' },
]

const BASE_URL = 'https://api.minimaxi.com/v1'

export class MiniMaxProvider implements Provider {
  readonly name = 'minimax'
  constructor(private apiKey: string) {}
  listModels(): ModelInfo[] { return PROVIDER_MODELS }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const res = await fetch(`${BASE_URL}/text/chatcompletion_v2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: false }),
      signal,
    })
    if (!res.ok) throw new Error(`MiniMax ${res.status}: ${await res.text()}`)
    const data = await res.json()
    return data.choices?.[0]?.message?.content ?? ''
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const res = await fetch(`${BASE_URL}/text/chatcompletion_v2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: true }),
      signal,
    })
    if (!res.ok) throw new Error(`MiniMax ${res.status}: ${await res.text()}`)
    await readSSE(res, model, onChunk)
  }
}
