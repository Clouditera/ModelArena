import { GoogleGenerativeAI } from '@google/generative-ai'
import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

const PROVIDER_MODELS: ModelInfo[] = [
  { id: 'gemini-3.1-pro-high',            name: 'Gemini 3.1 Pro High',            provider: 'gemini', vendor: 'Google', tag: '推理旗舰', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-3.1-pro-low',             name: 'Gemini 3.1 Pro Low',             provider: 'gemini', vendor: 'Google', tag: '轻量旗舰', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-3.1-flash-image',         name: 'Gemini 3.1 Flash Image',         provider: 'gemini', vendor: 'Google', tag: '图像理解', ctx: '2M', color: '#1a73e8', glyph: 'G' },
  { id: 'gemini-3.1-flash-image-preview', name: 'Gemini 3.1 Flash Image Preview', provider: 'gemini', vendor: 'Google', tag: '图像预览', ctx: '2M', color: '#1a73e8', glyph: 'G' },
]

export class GeminiProvider implements Provider {
  readonly name = 'gemini'
  private client: GoogleGenerativeAI

  constructor(apiKey: string) {
    this.client = new GoogleGenerativeAI(apiKey)
  }

  listModels(): ModelInfo[] { return PROVIDER_MODELS }

  private toHistory(messages: Message[]) {
    return messages
      .filter(m => m.role !== 'system')
      .map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }))
  }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const genModel = this.client.getGenerativeModel({ model })
    const history = this.toHistory(messages.slice(0, -1))
    const chat = genModel.startChat({ history })
    const res = await chat.sendMessage(messages[messages.length - 1].content)
    return res.response.text()
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const genModel = this.client.getGenerativeModel({ model })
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
