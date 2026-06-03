import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

// 可注入的 fetch（用于 Web 端走 Next.js 服务端代理绕过浏览器跨域）
type Fetcher = (input: string, init: RequestInit) => Promise<Response>
let _relayFetch: Fetcher = (input, init) => fetch(input, init)
export function setRelayFetch(f: Fetcher | null) {
  _relayFetch = f ?? ((input, init) => fetch(input, init))
}

export class RelayProvider implements Provider {
  readonly name = 'relay'

  constructor(private baseUrl: string, private apiKey: string) {}

  listModels(): ModelInfo[] { return [] }

  private endpoint(path: string): string {
    return this.baseUrl.replace(/\/$/, '') + path
  }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    let res: Response
    try {
      res = await _relayFetch(this.endpoint('/chat/completions'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({ model, messages, stream: false }),
        signal,
      })
    } catch (err) {
      throw new Error(`无法连接到中转站 ${this.baseUrl}，请确认 URL 是否正确或网络是否可用（${(err as Error).message}）`)
    }
    if (!res.ok) throw new Error(`Relay ${res.status}: ${await res.text()}`)
    const text = await res.text()
    if (text.trimStart().startsWith('<')) {
      throw new Error(`API 地址返回了 HTML 页面，请检查 Base URL 是否正确（当前：${this.baseUrl}）`)
    }
    let data: Record<string, unknown>
    try { data = JSON.parse(text) } catch {
      throw new Error(`中转站返回了非 JSON 响应：${text.slice(0, 200)}`)
    }
    if (data.error) throw new Error(JSON.stringify(data.error))
    type Choice = { message?: { content?: string }; text?: string }
    const choices = data.choices as Choice[] | undefined
    return choices?.[0]?.message?.content ?? choices?.[0]?.text ?? ''
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    let res: Response
    try {
      res = await _relayFetch(this.endpoint('/chat/completions'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
        body: JSON.stringify({ model, messages, stream: true }),
        signal,
      })
    } catch (err) {
      throw new Error(`无法连接到中转站 ${this.baseUrl}，请确认 URL 是否正确或网络是否可用（${(err as Error).message}）`)
    }
    if (!res.ok) throw new Error(`Relay ${res.status}: ${await res.text()}`)

    const contentType = res.headers.get('content-type') ?? ''
    if (contentType.includes('text/html')) {
      throw new Error(`API 地址返回了 HTML 页面，请检查 Base URL 是否正确（当前：${this.baseUrl}）`)
    }

    // 读取完整响应体，兼容 SSE 流式和非流式 JSON 两种返回格式
    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let buf = ''
    let hasContent = false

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
        if (delta) {
          onChunk({ modelId: model, delta, done: false })
          hasContent = true
        }
      }
    }

    // 若整个流没有解析到任何 SSE delta，尝试将剩余 buf 当作普通 JSON 解析
    // 部分中转站对某些模型直接返回非流式 JSON（即使请求了 stream:true）
    if (!hasContent && buf.trim()) {
      try {
        const json = JSON.parse(buf.trim())
        if (json.error) throw new Error(JSON.stringify(json.error))
        const content =
          json.choices?.[0]?.message?.content ??
          json.choices?.[0]?.text ??
          ''
        if (content) {
          onChunk({ modelId: model, delta: content, done: false })
          hasContent = true
        }
      } catch (e) {
        if (!(e instanceof SyntaxError)) throw e
      }
    }

    // 流式无内容时回退非流式请求（部分中转站 stream:true 返回空流）
    if (!hasContent) {
      const content = await this.chat(model, messages, signal)
      if (content) {
        onChunk({ modelId: model, delta: content, done: false })
        hasContent = true
      }
    }

    onChunk({ modelId: model, delta: '', done: true })
  }
}
