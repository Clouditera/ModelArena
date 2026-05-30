import { GoogleGenerativeAI } from '@google/generative-ai'
import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'gemini-2.5-pro',              name: 'Gemini 2.5 Pro',              provider: 'gemini', vendor: 'Google', tag: '均衡旗舰', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-2.5-flash-thinking',   name: 'Gemini 2.5 Flash Thinking',   provider: 'gemini', vendor: 'Google', tag: '推理轻量', ctx: '1M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-2.5-flash',            name: 'Gemini 2.5 Flash',            provider: 'gemini', vendor: 'Google', tag: '轻量极速', ctx: '1M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-3-pro-preview',        name: 'Gemini 3 Pro Preview',        provider: 'gemini', vendor: 'Google', tag: '旗舰预览', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-3-flash-preview',      name: 'Gemini 3 Flash Preview',      provider: 'gemini', vendor: 'Google', tag: '极速预览', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-3.1-pro-preview',      name: 'Gemini 3.1 Pro Preview',      provider: 'gemini', vendor: 'Google', tag: '旗舰预览', ctx: '2M', color: '#1a73e8', glyph: 'G' },
]

export class GeminiProvider implements Provider {
  readonly name = 'gemini'
  private client: GoogleGenerativeAI
  private baseUrl?: string

  constructor(apiKey: string, baseUrl?: string) {
    this.client = new GoogleGenerativeAI(apiKey)
    this.baseUrl = baseUrl
  }

  listModels(): ModelInfo[] { return PROVIDER_MODELS }

  private getModel(model: string) {
    return this.client.getGenerativeModel(
      { model },
      this.baseUrl ? { baseUrl: this.baseUrl } : undefined
    )
  }

  private toHistory(messages: Message[]) {
    return messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
  }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const genModel = this.getModel(model)
    const history = this.toHistory(messages.slice(0, -1))
    const chat = genModel.startChat({ history })
    const res = await chat.sendMessage(messages[messages.length - 1].content)
    return res.response.text()
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const genModel = this.getModel(model)
    const history = this.toHistory(messages.slice(0, -1))
    const chat = genModel.startChat({ history })
    const res = await chat.sendMessageStream(messages[messages.length - 1].content)
    for await (const chunk of res.stream) {
      const text = chunk.text()
      if (text) onChunk({ modelId: model, delta: text, done: false })
    }
    onChunk({ modelId: model, delta: '', done: true })
  }
}
