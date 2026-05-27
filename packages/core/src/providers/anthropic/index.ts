import Anthropic from '@anthropic-ai/sdk'
import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'claude-opus-4-7',           name: 'Claude Opus 4.7',   provider: 'anthropic', vendor: 'Anthropic', tag: '超级旗舰', ctx: '200K', color: '#c85c1a', glyph: 'C' },
  { id: 'claude-opus-4-6',           name: 'Claude Opus 4.6',   provider: 'anthropic', vendor: 'Anthropic', tag: '旗舰推理', ctx: '200K', color: '#c85c1a', glyph: 'C' },
  { id: 'claude-sonnet-4-6',         name: 'Claude Sonnet 4.6', provider: 'anthropic', vendor: 'Anthropic', tag: '均衡旗舰', ctx: '200K', color: '#c85c1a', glyph: 'C' },
  { id: 'claude-sonnet-4-5-20250929', name: 'Claude Sonnet 4.5', provider: 'anthropic', vendor: 'Anthropic', tag: '均衡稳定', ctx: '200K', color: '#c85c1a', glyph: 'C' },
]

export class AnthropicProvider implements Provider {
  readonly name = 'anthropic'
  private client: Anthropic

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true })
  }

  listModels(): ModelInfo[] { return PROVIDER_MODELS }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const { system, userMessages } = splitSystem(messages)
    const res = await this.client.messages.create(
      { model, max_tokens: 4096, system, messages: userMessages },
      { signal }
    )
    return res.content[0]?.type === 'text' ? res.content[0].text : ''
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const { system, userMessages } = splitSystem(messages)
    const stream = await this.client.messages.create(
      { model, max_tokens: 4096, system, messages: userMessages, stream: true },
      { signal }
    )
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        onChunk({ modelId: model, delta: event.delta.text, done: false })
      }
    }
    onChunk({ modelId: model, delta: '', done: true })
  }
}

function splitSystem(messages: Message[]) {
  const system = messages.find(m => m.role === 'system')?.content
  const userMessages = messages
    .filter(m => m.role !== 'system')
    .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }))
  return { system, userMessages }
}
