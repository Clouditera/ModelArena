import OpenAI from 'openai'
import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'gpt-5.5',             name: 'GPT-5.5',             provider: 'openai', vendor: 'OpenAI', tag: '旗舰增强',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.4',             name: 'GPT-5.4',             provider: 'openai', vendor: 'OpenAI', tag: '旗舰多模态', ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.4-mini',        name: 'GPT-5.4 Mini',        provider: 'openai', vendor: 'OpenAI', tag: '轻量极速',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.3-codex',       name: 'GPT-5.3 Codex',       provider: 'openai', vendor: 'OpenAI', tag: '代码专精',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.3-codex-spark', name: 'GPT-5.3 Codex Spark', provider: 'openai', vendor: 'OpenAI', tag: '代码加速',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.2',             name: 'GPT-5.2',             provider: 'openai', vendor: 'OpenAI', tag: '均衡旗舰',   ctx: '128K', color: '#0f1626', glyph: 'G' },
  { id: 'gpt-5.2-codex',       name: 'GPT-5.2 Codex',       provider: 'openai', vendor: 'OpenAI', tag: '代码均衡',   ctx: '128K', color: '#0f1626', glyph: 'G' },
]

export class OpenAIProvider implements Provider {
  readonly name = 'openai'
  private client: OpenAI

  constructor(apiKey: string, baseURL?: string) {
    this.client = new OpenAI({ apiKey, baseURL, dangerouslyAllowBrowser: true })
  }

  listModels(): ModelInfo[] { return PROVIDER_MODELS }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const res = await this.client.chat.completions.create(
      { model, messages, stream: false },
      { signal }
    )
    return res.choices[0]?.message?.content ?? ''
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const stream = await this.client.chat.completions.create({ model, messages, stream: true }, { signal })
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content ?? ''
      if (delta) onChunk({ modelId: model, delta, done: false })
    }
    onChunk({ modelId: model, delta: '', done: true })
  }
}
