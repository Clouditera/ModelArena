import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

export class RelayProvider implements Provider {
  readonly name = 'relay'

  constructor(private baseUrl: string, private apiKey: string) {}

  listModels(): ModelInfo[] { return [] }

  private endpoint(path: string): string {
    return this.baseUrl.replace(/\/$/, '') + path
  }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const res = await fetch(this.endpoint('/chat/completions'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: false }),
      signal,
    })
    if (!res.ok) throw new Error(`Relay ${res.status}: ${await res.text()}`)
    const data = await res.json()
    if (data.error) throw new Error(JSON.stringify(data.error))
    return data.choices?.[0]?.message?.content ?? data.choices?.[0]?.text ?? ''
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const res = await fetch(this.endpoint('/chat/completions'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: true }),
      signal,
    })
    if (!res.ok) throw new Error(`Relay ${res.status}: ${await res.text()}`)

    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let buf = ''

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
        const delta = (choice?.delta?.content as string | null | undefined)
          ?? (choice?.delta?.reasoning_content as string | null | undefined)
          ?? choice?.text
          ?? ''
        if (delta) onChunk({ modelId: model, delta, done: false })
      }
    }
    onChunk({ modelId: model, delta: '', done: true })
  }
}
