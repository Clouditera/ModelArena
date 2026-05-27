/**
 * WebDirectProvider — web 包专用
 *
 * 通过 Next.js API Route /api/web-chat 做服务端代理，
 * 将请求转发给各大模型的 Web 端 API（无需 API Key，需用户先登录对应网站并提供 Cookie）。
 */
import type { Provider } from '@model-arena/core'
import type { Message, ModelInfo, StreamChunk } from '@model-arena/core'
import { WEB_MODELS } from '@model-arena/core'

export class WebDirectProvider implements Provider {
  readonly name = 'web'

  constructor(private readonly getCookies: () => Partial<Record<string, string>>) {}

  listModels(): ModelInfo[] {
    return WEB_MODELS
  }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    let result = ''
    await this.chatStream(
      model,
      messages,
      (chunk) => { if (!chunk.done && chunk.delta) result += chunk.delta },
      signal,
    )
    return result
  }

  async chatStream(
    model: string,
    messages: Message[],
    onChunk: (chunk: StreamChunk) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const cookies = this.getCookies()
    const modelCookieKey = model.replace('web:', '') // e.g. 'chatgpt' | 'claude' | ...
    const cookieStr = cookies[modelCookieKey] ?? ''

    const res = await fetch('/api/web-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modelId: model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        cookies: cookieStr,
      }),
      signal,
    })

    if (!res.ok) {
      const text = await res.text().catch(() => '')
      let errMsg = `HTTP ${res.status}`
      try { errMsg = JSON.parse(text).error ?? errMsg } catch { /* ignore */ }
      onChunk({ modelId: model, delta: '', done: true, error: errMsg })
      return
    }

    const reader = res.body!.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    const processLine = (line: string): boolean => {
      const trimmed = line.trim()
      if (!trimmed.startsWith('data: ')) return false
      const data = trimmed.slice(6)
      if (!data) return false
      try {
        const parsed = JSON.parse(data) as { delta?: string; done?: boolean; error?: string }
        if (parsed.error) {
          onChunk({ modelId: model, delta: '', done: true, error: parsed.error })
          return true
        }
        if (parsed.done) {
          onChunk({ modelId: model, delta: '', done: true })
          return true
        }
        if (parsed.delta) {
          onChunk({ modelId: model, delta: parsed.delta, done: false })
        }
      } catch { /* skip malformed */ }
      return false
    }

    try {
      outer: while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        // split on SSE message boundaries (\n\n), keep incomplete tail in buffer
        let boundary: number
        while ((boundary = buffer.indexOf('\n\n')) !== -1) {
          const message = buffer.slice(0, boundary)
          buffer = buffer.slice(boundary + 2)
          for (const line of message.split('\n')) {
            if (processLine(line)) break outer
          }
        }
      }
    } finally {
      reader.releaseLock()
    }

    onChunk({ modelId: model, delta: '', done: true })
  }
}
