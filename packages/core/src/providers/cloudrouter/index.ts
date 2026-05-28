import type { Provider } from '../provider'
import type { Message, ModelInfo, StreamChunk } from '../../types/index'

const BASE_URL = 'https://console.cloudrouter.online/v1'

// 静态占位：key 未加载时显示（available=false），加载后被动态列表替换
export const CLOUDROUTER_MODELS: ModelInfo[] = []

// 判断模型使用哪套 API（根据模型 id 前缀）
function apiType(model: string): 'responses' | 'messages' | 'chat' {
  if (
    model.startsWith('gpt-') ||
    model.startsWith('o1') || model.startsWith('o3') || model.startsWith('o4') ||
    model === 'o3'
  ) return 'responses'
  if (model.startsWith('claude-') || model.startsWith('gemini-')) return 'messages'
  return 'chat'
}

export class CloudRouterProvider implements Provider {
  readonly name = 'cloudrouter'
  private cachedModels: ModelInfo[] | null = null

  constructor(private apiKey: string) {}

  async listModelsAsync(): Promise<ModelInfo[]> {
    if (this.cachedModels) return this.cachedModels
    try {
      const res = await fetch(`${BASE_URL}/models`, {
        headers: { Authorization: `Bearer ${this.apiKey}` },
      })
      if (!res.ok) return []
      const data = await res.json()
      const ids: string[] = (data.data ?? []).map((m: { id: string }) => m.id)
      this.cachedModels = ids.map(id => {
        const { vendor, color, glyph } = inferVendorMeta(id)
        return {
          id,
          name: id,
          provider: 'cloudrouter' as const,
          vendor,
          tag: apiType(id) === 'responses' ? 'OpenAI' : apiType(id) === 'messages' ? 'Claude' : '国内模型',
          ctx: '—',
          color,
          glyph,
        }
      })
      return this.cachedModels
    } catch {
      return []
    }
  }

  // Provider 接口要求同步，返回缓存；首次调用前需先调用 listModelsAsync
  listModels(): ModelInfo[] { return this.cachedModels ?? [] }

  hasModels(): boolean { return this.cachedModels !== null }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const type = apiType(model)
    if (type === 'responses') return this.chatViaResponses(model, messages, signal)
    if (type === 'messages') return this.chatViaMessages(model, messages, signal)
    return this.chatViaCompletions(model, messages, signal)
  }

  async chatStream(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const type = apiType(model)
    if (type === 'responses') return this.streamViaResponses(model, messages, onChunk, signal)
    if (type === 'messages') return this.streamViaMessages(model, messages, onChunk, signal)
    return this.streamViaCompletions(model, messages, onChunk, signal)
  }

  // ── OpenAI Responses API ──────────────────────────────────────────────────

  private async chatViaResponses(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const input = messagesToInput(messages)
    const res = await fetch(`${BASE_URL}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, input, stream: true }),
      signal,
    })
    if (!res.ok) throw new Error(`CloudRouter ${res.status}: ${await res.text()}`)
    let text = ''
    await readResponsesSSE(res, d => { text += d })
    return text
  }

  private async streamViaResponses(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const input = messagesToInput(messages)
    const res = await fetch(`${BASE_URL}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, input, stream: true }),
      signal,
    })
    if (!res.ok) throw new Error(`CloudRouter ${res.status}: ${await res.text()}`)
    await readResponsesSSE(res, d => onChunk({ modelId: model, delta: d, done: false }))
    onChunk({ modelId: model, delta: '', done: true })
  }

  // ── Anthropic Messages API ────────────────────────────────────────────────

  private async chatViaMessages(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const { system, userMessages } = splitSystem(messages)
    const body: Record<string, unknown> = { model, max_tokens: 4096, messages: userMessages, stream: true }
    if (system) body.system = system
    const res = await fetch(`${BASE_URL}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}`, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body),
      signal,
    })
    if (!res.ok) throw new Error(`CloudRouter ${res.status}: ${await res.text()}`)
    let text = ''
    await readMessagesSSE(res, d => { text += d })
    return text
  }

  private async streamViaMessages(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const { system, userMessages } = splitSystem(messages)
    const body: Record<string, unknown> = { model, max_tokens: 4096, messages: userMessages, stream: true }
    if (system) body.system = system
    const res = await fetch(`${BASE_URL}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}`, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(body),
      signal,
    })
    if (!res.ok) throw new Error(`CloudRouter ${res.status}: ${await res.text()}`)
    await readMessagesSSE(res, d => onChunk({ modelId: model, delta: d, done: false }))
    onChunk({ modelId: model, delta: '', done: true })
  }

  // ── OpenAI Chat Completions（国内模型）───────────────────────────────────

  private async chatViaCompletions(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: false }),
      signal,
    })
    if (!res.ok) throw new Error(`CloudRouter ${res.status}: ${await res.text()}`)
    const data = await res.json()
    if (data.error) throw new Error(JSON.stringify(data.error))
    const msg = data.choices?.[0]?.message ?? data.choices?.[0] ?? {}
    return (
      // 标准 OpenAI: choices[0].message.content
      msg.content ||
      // 推理模型: reasoning_content
      msg.reasoning_content ||
      // 嵌套 data 格式: data.choices[0].content 或 data.choices[0].message.content
      data.data?.choices?.[0]?.content ||
      data.data?.choices?.[0]?.message?.content ||
      // 其他兜底
      data.output?.text ||
      ''
    )
  }

  private async streamViaCompletions(model: string, messages: Message[], onChunk: (c: StreamChunk) => void, signal?: AbortSignal): Promise<void> {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model, messages, stream: true }),
      signal,
    })
    if (!res.ok) throw new Error(`CloudRouter ${res.status}: ${await res.text()}`)
    // 某些接口返回 200 但 body 是 JSON 而非 SSE，提前检测并抛出
    const ct = res.headers.get('content-type') ?? ''
    if (ct.includes('application/json')) {
      const body = await res.json().catch(() => null)
      if (body?.error) throw new Error(JSON.stringify(body.error))
      const content =
        body?.choices?.[0]?.message?.content ||
        body?.choices?.[0]?.text ||
        body?.data?.choices?.[0]?.message?.content ||
        body?.data?.choices?.[0]?.content ||
        body?.output?.text ||
        ''
      if (content) onChunk({ modelId: model, delta: content, done: false })
      onChunk({ modelId: model, delta: '', done: true })
      return
    }
    let hasContent = false
    await readCompletionsSSE(res, model, chunk => { hasContent = true; onChunk(chunk) })
    // SSE 全程无内容时，回退非流式请求
    if (!hasContent) {
      const content = await this.chatViaCompletions(model, messages, signal)
      if (content) {
        onChunk({ modelId: model, delta: content, done: false })
      } else {
        throw new Error(`模型 ${model} 未返回任何内容，CloudRouter 当前分组可能不支持该模型`)
      }
    }
    onChunk({ modelId: model, delta: '', done: true })
  }
}

// ── SSE readers ───────────────────────────────────────────────────────────────

async function readResponsesSSE(res: Response, onDelta: (d: string) => void): Promise<void> {
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n'); buf = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.startsWith('data: ') || line === 'data: [DONE]') continue
      let ev: Record<string, unknown>
      try { ev = JSON.parse(line.slice(6)) } catch { continue }
      if (ev.error) throw new Error(JSON.stringify(ev.error))
      if (ev.type === 'response.output_text.delta' && typeof ev.delta === 'string') onDelta(ev.delta)
    }
  }
}

async function readMessagesSSE(res: Response, onDelta: (d: string) => void): Promise<void> {
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n'); buf = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.startsWith('data: ') || line === 'data: [DONE]') continue
      let ev: Record<string, unknown>
      try { ev = JSON.parse(line.slice(6)) } catch { continue }
      if (ev.error) throw new Error(JSON.stringify(ev.error))
      const delta = ev.delta as Record<string, unknown> | undefined
      if (ev.type === 'content_block_delta' && delta?.type === 'text_delta' && typeof delta.text === 'string') onDelta(delta.text)
    }
  }
}

async function readCompletionsSSE(res: Response, modelId: string, onChunk: (c: StreamChunk) => void): Promise<void> {
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n'); buf = lines.pop() ?? ''
    for (const line of lines) {
      // 同时兼容 "data: " 和 "data:" 两种格式
      let dataStr: string | null = null
      if (line.startsWith('data: ')) dataStr = line.slice(6)
      else if (line.startsWith('data:') && !line.startsWith('data: ')) dataStr = line.slice(5)
      if (!dataStr || dataStr === '[DONE]') continue
      let chunk: Record<string, unknown>
      try { chunk = JSON.parse(dataStr) } catch { continue }
      if (chunk.error) throw new Error(JSON.stringify(chunk.error))

      // 按优先级尝试各种格式
      type Choice = { delta?: Record<string, unknown>; message?: Record<string, unknown>; text?: string }
      // 支持标准 choices 和嵌套在 data.choices 里的格式
      const choices = (chunk.choices as Choice[] | undefined)
        ?? ((chunk.data as Record<string, unknown> | undefined)?.choices as Choice[] | undefined)
      const choice = choices?.[0]
      const src = choice?.delta ?? choice?.message ?? {}

      const delta =
        // 1. 标准 OpenAI delta.content
        (src.content as string | null | undefined) ||
        // 2. 推理模型 reasoning_content（DeepSeek-R1 等）
        (src.reasoning_content as string | null | undefined) ||
        // 3. 直接 text 字段
        (choice?.text as string | null | undefined) ||
        // 4. Zhipu 原生 v3 格式：{"event":"add","data":"内容"}
        (chunk.event === 'add' && typeof chunk.data === 'string' ? chunk.data : null) ||
        ''
      if (delta) onChunk({ modelId, delta, done: false })
    }
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function splitSystem(messages: Message[]) {
  const system = messages.find(m => m.role === 'system')?.content
  const userMessages = messages
    .filter(m => m.role !== 'system')
    .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }))
  return { system, userMessages }
}

function messagesToInput(messages: Message[]): string | Array<{ role: string; content: string }> {
  const filtered = messages.filter(m => m.role !== 'system')
  if (filtered.length === 1 && filtered[0].role === 'user') return filtered[0].content
  return filtered.map(m => ({ role: m.role, content: m.content }))
}

function inferVendorMeta(id: string): { vendor: string; color: string; glyph: string } {
  const lower = id.toLowerCase()
  if (lower.startsWith('gpt-') || lower.startsWith('o1') || lower.startsWith('o3') || lower.startsWith('o4'))
    return { vendor: 'OpenAI',     color: '#0f1626', glyph: 'G'  }
  if (lower.startsWith('claude-'))
    return { vendor: 'Anthropic',  color: '#c85c1a', glyph: 'C'  }
  if (lower.startsWith('gemini-'))
    return { vendor: 'Google',     color: '#1a73e8', glyph: 'G'  }
  if (lower.startsWith('deepseek-'))
    return { vendor: 'DeepSeek',   color: '#2b5ce6', glyph: 'D'  }
  if (lower.startsWith('kimi-') || lower.startsWith('moonshot-'))
    return { vendor: 'Moonshot AI',color: '#7c3aed', glyph: 'K'  }
  if (lower.startsWith('glm-') || lower.startsWith('gml-'))
    return { vendor: '智谱 AI',    color: '#0062cc', glyph: 'Z'  }
  if (lower.startsWith('qwen-'))
    return { vendor: '阿里云',     color: '#ff6a00', glyph: 'Q'  }
  if (lower.startsWith('minimax-') || lower.startsWith('abab'))
    return { vendor: 'MiniMax',    color: '#e63946', glyph: 'M'  }
  if (lower.startsWith('mimo-'))
    return { vendor: 'MiMo',       color: '#2d6a4f', glyph: 'Mi' }
  return { vendor: 'CloudRouter', color: '#6366f1', glyph: 'CR' }
}
