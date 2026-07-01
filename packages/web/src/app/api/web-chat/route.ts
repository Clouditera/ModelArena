import { NextRequest } from 'next/server'

// Web 直连各模型 API 配置
const WEB_CONFIGS: Record<string, {
  loginCheckUrl: string
  url: string | ((body: Record<string, unknown>) => string)
  method: 'POST'
  buildHeaders: (cookies: string) => Record<string, string>
  buildBody: (messages: { role: string; content: string }[]) => unknown
  parseChunk: (raw: string, lastText: string) => { delta?: string; done?: boolean }
}> = {
  'web:chatgpt': {
    loginCheckUrl: 'https://chatgpt.com/api/auth/session',
    url: 'https://chatgpt.com/backend-api/conversation',
    method: 'POST',
    buildHeaders: (cookies) => ({
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      'Referer': 'https://chatgpt.com/',
      'Origin': 'https://chatgpt.com',
    }),
    buildBody: (messages) => ({
      action: 'next',
      messages: messages.slice(-1).map(m => ({
        id: crypto.randomUUID(),
        role: m.role === 'user' ? 'user' : 'assistant',
        author: { role: m.role === 'user' ? 'user' : 'assistant' },
        content: { content_type: 'text', parts: [m.content] },
      })),
      model: 'auto',
      parent_message_id: crypto.randomUUID(),
      timezone_offset_min: -480,
      history_and_training_disabled: true,
    }),
    parseChunk: (raw, lastText) => {
      if (raw === '[DONE]') return { done: true }
      try {
        const d = JSON.parse(raw)
        if (d.message?.status === 'finished_successfully') return { done: true }
        const text = d.message?.content?.parts?.[0]
        if (typeof text === 'string' && text !== lastText) {
          const delta = text.startsWith(lastText) ? text.slice(lastText.length) : text
          return { delta }
        }
      } catch { /* skip */ }
      return {}
    },
  },

  'web:deepseek': {
    loginCheckUrl: 'https://chat.deepseek.com/api/v0/users/current',
    url: 'https://chat.deepseek.com/api/v0/chat/completions',
    method: 'POST',
    buildHeaders: (cookies) => ({
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      'Referer': 'https://chat.deepseek.com/',
      'Origin': 'https://chat.deepseek.com',
    }),
    buildBody: (messages) => ({
      model: 'deepseek_chat',
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      stream: true,
    }),
    parseChunk: (raw) => {
      if (raw === '[DONE]') return { done: true }
      try {
        const d = JSON.parse(raw)
        const text = d.choices?.[0]?.delta?.content
        if (typeof text === 'string') return { delta: text }
      } catch { /* skip */ }
      return {}
    },
  },

  'web:kimi': {
    loginCheckUrl: 'https://kimi.moonshot.cn/api/user',
    url: 'https://kimi.moonshot.cn/api/chat/__CONV__/completion/stream',
    method: 'POST',
    buildHeaders: (cookies) => ({
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      'Referer': 'https://kimi.moonshot.cn/',
      'Origin': 'https://kimi.moonshot.cn',
    }),
    buildBody: (messages) => ({
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      use_search: false,
      extend: { sidebar: true },
    }),
    parseChunk: (raw) => {
      try {
        const d = JSON.parse(raw)
        if (d.event === 'cmpl' && d.text) return { delta: d.text }
        if (d.event === 'all_done') return { done: true }
      } catch { /* skip */ }
      return {}
    },
  },

  'web:qwen': {
    loginCheckUrl: 'https://tongyi.aliyun.com/qianwen/api/user/current',
    url: 'https://tongyi.aliyun.com/qianwen/api/chat/completions',
    method: 'POST',
    buildHeaders: (cookies) => ({
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      'Referer': 'https://tongyi.aliyun.com/',
      'Origin': 'https://tongyi.aliyun.com',
      'X-Platform': 'web',
    }),
    buildBody: (messages) => ({
      model: 'qwen-max',
      messages: messages.map(m => ({ role: m.role, content: m.content })),
      stream: true,
    }),
    parseChunk: (raw) => {
      if (raw === '[DONE]') return { done: true }
      try {
        const d = JSON.parse(raw)
        const text = d.choices?.[0]?.delta?.content
        if (typeof text === 'string') return { delta: text }
      } catch { /* skip */ }
      return {}
    },
  },
}

// Claude 特殊处理（需要多步）
async function handleClaude(
  messages: { role: string; content: string }[],
  cookies: string,
  signal: AbortSignal,
  controller: ReadableStreamDefaultController<Uint8Array>,
) {
  const enc = new TextEncoder()
  const send = (data: string) => controller.enqueue(enc.encode(`data: ${data}\n\n`))

  // 1. 获取 org_id
  const accountRes = await fetch('https://claude.ai/api/auth/current_account', {
    headers: {
      'Cookie': cookies,
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    },
    signal,
  })
  if (!accountRes.ok) throw new Error('未登录 Claude.ai，请先在浏览器访问 claude.ai 登录')
  const account = await accountRes.json()
  const orgId = account?.account?.memberships?.[0]?.organization?.uuid
  if (!orgId) throw new Error('无法获取 Claude.ai 组织 ID，请重新登录')

  // 2. 创建会话
  const convRes = await fetch(
    `https://claude.ai/api/organizations/${orgId}/chat_conversations`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Origin': 'https://claude.ai',
        'Referer': 'https://claude.ai/',
      },
      body: JSON.stringify({ uuid: crypto.randomUUID(), name: '' }),
      signal,
    }
  )
  if (!convRes.ok) throw new Error('无法创建 Claude.ai 会话')
  const conv = await convRes.json()
  const convId = conv.uuid

  // 3. 发送并流式读取
  const prompt = messages[messages.length - 1]?.content ?? ''
  const streamRes = await fetch(
    `https://claude.ai/api/organizations/${orgId}/chat_conversations/${convId}/completion`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
        'Cookie': cookies,
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Origin': 'https://claude.ai',
        'Referer': 'https://claude.ai/',
        'anthropic-client-version': '2024-05-27',
      },
      body: JSON.stringify({
        prompt,
        timezone: 'Asia/Shanghai',
        attachments: [],
        files: [],
      }),
      signal,
    }
  )
  if (!streamRes.ok) {
    console.error('[Claude] 流式请求失败', streamRes.status)
    throw new Error('Claude.ai 请求失败，请刷新 claude.ai 后重试')
  }

  const reader = streamRes.body!.getReader()
  const decoder = new TextDecoder()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    const raw = decoder.decode(value, { stream: true })
    for (const line of raw.split('\n')) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (!data) continue
      try {
        const d = JSON.parse(data)
        if (d.type === 'completion' && d.completion) {
          send(JSON.stringify({ delta: d.completion }))
        }
        if (d.type === 'message_stop') {
          send(JSON.stringify({ done: true }))
          return
        }
      } catch { /* skip */ }
    }
  }
  send(JSON.stringify({ done: true }))
}

export async function POST(req: NextRequest) {
  const { modelId, messages, cookies } = await req.json() as {
    modelId: string
    messages: { role: string; content: string }[]
    cookies: string
  }

  if (!modelId || !messages || !Array.isArray(messages)) {
    return new Response('Bad Request', { status: 400 })
  }

  if (!cookies) {
    return new Response(
      JSON.stringify({ error: `请在浏览器中先登录对应网站，然后通过扩展或本页面授权 Cookie 传入。` }),
      { status: 403, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const ac = new AbortController()
  req.signal.addEventListener('abort', () => ac.abort())

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const enc = new TextEncoder()
      const send = (data: string) => controller.enqueue(enc.encode(`data: ${data}\n\n`))

      try {
        if (modelId === 'web:claude') {
          await handleClaude(messages, cookies, ac.signal, controller)
        } else {
          const config = WEB_CONFIGS[modelId]
          if (!config) throw new Error(`不支持的 Web 模型: ${modelId}`)

          const body = config.buildBody(messages)
          const res = await fetch(config.url as string, {
            method: config.method,
            headers: config.buildHeaders(cookies),
            body: typeof body === 'string' ? body : JSON.stringify(body),
            signal: ac.signal,
          })

          if (!res.ok) {
            console.error('[Web 直连] 请求失败', res.status)
            throw new Error('请先在浏览器中打开并登录对应网站，然后重试')
          }

          const reader = res.body!.getReader()
          const decoder = new TextDecoder()
          let lastText = ''

          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            const raw = decoder.decode(value, { stream: true })
            for (const line of raw.split('\n')) {
              const trimmed = line.trim()
              if (!trimmed) continue
              const data = trimmed.startsWith('data: ') ? trimmed.slice(6) : trimmed
              if (!data) continue
              const parsed = config.parseChunk(data, lastText)
              if (parsed.done) {
                send(JSON.stringify({ done: true }))
                return
              }
              if (parsed.delta) {
                send(JSON.stringify({ delta: parsed.delta }))
                lastText += parsed.delta
              }
            }
          }
          send(JSON.stringify({ done: true }))
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          send(JSON.stringify({ error: (err as Error).message }))
        }
      } finally {
        controller.close()
      }
    },
    cancel() { ac.abort() },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}
