import type { WebChatRequest, WebChatChunk, WebLoginStatusRequest, WebAbortRequest } from '@model-arena/core'
import { getWebRequestConfig, WEB_LOGIN_URLS } from '@model-arena/core'
import { chatGPTStream } from '../chatgpt'

// 存储活跃请求的 AbortController
const activeRequests = new Map<string, AbortController>()

export default defineBackground(() => {
  // 点击扩展图标时打开 Arena 页面
  chrome.action.onClicked.addListener(() => {
    chrome.tabs.create({ url: chrome.runtime.getURL('arena.html') })
  })

  // 处理来自 arena/panel 页面的消息
  chrome.runtime.onMessage.addListener((msg: unknown, _sender, sendResponse) => {
    const message = msg as { type?: string }

    if (message.type === 'WEB_CHAT_REQUEST') {
      handleWebChatRequest(msg as WebChatRequest)
      sendResponse({ ok: true })
      return false
    }

    if (message.type === 'WEB_ABORT_REQUEST') {
      const req = msg as WebAbortRequest
      activeRequests.get(req.requestId)?.abort()
      activeRequests.delete(req.requestId)
      sendResponse({ ok: true })
      return false
    }

    if (message.type === 'WEB_LOGIN_STATUS_REQUEST') {
      const req = msg as WebLoginStatusRequest
      checkLoginStatus(req.modelId).then(loggedIn => {
        sendResponse({ type: 'WEB_LOGIN_STATUS', modelId: req.modelId, loggedIn })
      })
      return true // 异步响应
    }

    return false
  })
})

async function checkLoginStatus(modelId: string): Promise<boolean> {
  try {
    if (modelId === 'web:chatgpt') {
      const res = await fetch('https://chatgpt.com/api/auth/session', { credentials: 'include' })
      if (!res.ok) return false
      const data = await res.json().catch(() => ({}))
      return !!data.accessToken
    }
    if (modelId === 'web:gemini') {
      const tabs = await chrome.tabs.query({ url: 'https://gemini.google.com/*' })
      if (!tabs.length || !tabs[0].id) return false
      const results = await chrome.scripting.executeScript({
        target: { tabId: tabs[0].id },
        func: () => {
          const match = /"SNlM0e":"([^"]+)"/.exec(document.documentElement.innerHTML)
          return !!match?.[1]
        },
      })
      return !!(results[0]?.result)
    }
    // glm / deepseek 走 API 代理，无需登录校验，恒为可用
    if (modelId === 'web:glm' || modelId === 'web:deepseek') {
      return true
    }
    const config = getWebRequestConfig(modelId as Parameters<typeof getWebRequestConfig>[0])
    const res = await fetch(config.loginCheckUrl, { credentials: 'include' })
    return res.ok || res.status === 200
  } catch {
    return false
  }
}

async function handleWebChatRequest(req: WebChatRequest) {
  const { requestId, modelId, messages } = req
  const ac = new AbortController()
  activeRequests.set(requestId, ac)

  const sendChunk = (chunk: Omit<WebChatChunk, 'type' | 'requestId'>) => {
    const msg: WebChatChunk = { type: 'WEB_CHAT_CHUNK', requestId, ...chunk }
    // 广播给所有扩展页面
    chrome.runtime.sendMessage(msg).catch(() => {})
  }

  try {
    // ChatGPT 需要 accessToken + Sentinel/PoW + stream_handoff，特殊处理
    if (modelId === 'web:chatgpt') {
      await chatGPTStream(messages, ac.signal, (chunk) => {
        if (chunk.error) sendChunk({ error: chunk.error })
        else if (chunk.done) sendChunk({ done: true })
        else if (chunk.delta) sendChunk({ text: chunk.delta })
      })
      return
    }

    const config = getWebRequestConfig(modelId as Parameters<typeof getWebRequestConfig>[0])

    // 特殊处理：Claude.ai 需要先获取 org_id 和创建会话
    if (modelId === 'web:claude') {
      await handleClaudeStream(config, messages, requestId, ac.signal, sendChunk)
    } else if (modelId === 'web:gemini') {
      await handleGeminiStream(messages, ac.signal, sendChunk)
    } else if (modelId === 'web:glm') {
      await handleGlmStream(messages, ac.signal, sendChunk)
    } else if (modelId === 'web:kimi') {
      await handleKimiStream(messages, ac.signal, sendChunk)
    } else if (modelId === 'web:deepseek') {
      await handleDeepseekStream(messages, ac.signal, sendChunk)
    } else {
      await handleGenericStream(config, messages, requestId, ac.signal, sendChunk)
    }
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      sendChunk({ done: true })
    } else {
      sendChunk({ error: `Web 直连失败: ${(err as Error).message}。请确认已登录对应网站。` })
    }
  } finally {
    activeRequests.delete(requestId)
  }
}

async function handleGenericStream(
  config: ReturnType<typeof getWebRequestConfig>,
  messages: { role: string; content: string }[],
  _requestId: string,
  signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  const body = config.buildBody(messages)
  const res = await fetch(config.url, {
    method: config.method,
    headers: config.buildHeaders(),
    body: typeof body === 'string' ? body : JSON.stringify(body),
    credentials: 'include',
    signal,
  })

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} — 请先登录`)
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

      const parsed = config.parseChunk(data)

      if (parsed.done) {
        sendChunk({ done: true })
        return
      }
      if (parsed.text !== undefined && parsed.text !== lastText) {
        // ChatGPT 返回全量文本，需要 diff
        const delta = parsed.text.startsWith(lastText)
          ? parsed.text.slice(lastText.length)
          : parsed.text
        if (delta) sendChunk({ text: delta })
        lastText = parsed.text
      }
    }
  }
  sendChunk({ done: true })
}

async function handleClaudeStream(
  _config: ReturnType<typeof getWebRequestConfig>,
  messages: { role: string; content: string }[],
  _requestId: string,
  signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  const claudeHeaders = {
    'Content-Type': 'application/json',
    'Origin': 'https://claude.ai',
    'Referer': 'https://claude.ai/',
    'anthropic-client-platform': 'web_claude_ai',
  }

  // 直接获取组织列表（/api/auth/current_account 已不可用）
  const orgsRes = await fetch('https://claude.ai/api/organizations', {
    headers: claudeHeaders,
    credentials: 'include', signal,
  })
  if (!orgsRes.ok) {
    const body = await orgsRes.text().catch(() => '')
    throw new Error(`未登录 Claude.ai (HTTP ${orgsRes.status})，请先访问 claude.ai 登录。详情：${body.slice(0, 200)}`)
  }
  const orgs = await orgsRes.json()
  const orgId = Array.isArray(orgs) ? (orgs[0]?.uuid ?? orgs[0]?.id) : null
  if (!orgId) throw new Error(`无法获取 Claude.ai 组织 ID，响应：${JSON.stringify(orgs).slice(0, 300)}`)

  return handleClaudeStreamWithOrg(orgId, claudeHeaders, messages, signal, sendChunk)
}

async function handleClaudeStreamWithOrg(
  orgId: string,
  claudeHeaders: Record<string, string>,
  messages: { role: string; content: string }[],
  signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  // 2. 创建新会话
  const convRes = await fetch(`https://claude.ai/api/organizations/${orgId}/chat_conversations`, {
    method: 'POST',
    headers: claudeHeaders,
    body: JSON.stringify({ uuid: crypto.randomUUID(), name: '' }),
    credentials: 'include', signal,
  })
  if (!convRes.ok) throw new Error(`无法创建 Claude.ai 会话 (HTTP ${convRes.status})`)
  const conv = await convRes.json()
  const convId = conv.uuid

  // 3. 发送消息并流式接收
  const prompt = messages[messages.length - 1]?.content ?? ''
  const streamRes = await fetch(
    `https://claude.ai/api/organizations/${orgId}/chat_conversations/${convId}/completion`,
    {
      method: 'POST',
      headers: { ...claudeHeaders, 'Accept': 'text/event-stream' },
      body: JSON.stringify({
        prompt,
        timezone: 'Asia/Shanghai',
        attachments: [],
        files: [],
      }),
      credentials: 'include', signal,
    }
  )
  if (!streamRes.ok) throw new Error(`Claude.ai 请求失败: HTTP ${streamRes.status}`)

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
        if (d.type === 'completion' && d.completion) sendChunk({ text: d.completion })
        if (d.type === 'message_stop') { sendChunk({ done: true }); return }
      } catch { /* skip */ }
    }
  }
  sendChunk({ done: true })
}

async function handleGeminiStream(
  messages: { role: string; content: string }[],
  _signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  const tabs = await chrome.tabs.query({ url: 'https://gemini.google.com/*' })
  if (!tabs.length || !tabs[0].id) {
    throw new Error('请先在浏览器中打开并登录 gemini.google.com，然后重试')
  }
  const tabId = tabs[0].id
  const prompt = messages[messages.length - 1]?.content ?? ''
  const reqId = Math.floor(Math.random() * 900000) + 100000

  type ScriptResult = { rawText: string } | { error: string }

  const results = await chrome.scripting.executeScript({
    target: { tabId },
    func: async (userPrompt: string, requestId: number) => {
      const html = document.documentElement.innerHTML
      const extractParam = (name: string): string | undefined =>
        new RegExp(`"${name}":"([^"]+)"`).exec(html)?.[1]

      const at = extractParam('SNlM0e')
      const bl = extractParam('cfb2h')
      if (!at) return { error: 'auth_required' }

      const payload = [null, JSON.stringify([[userPrompt, 0, null, []], null, ['', '', '']])]
      const formBody = new URLSearchParams({ at, 'f.req': JSON.stringify(payload) })

      const resp = await fetch(
        `/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate?bl=${bl ?? ''}&_reqid=${requestId}&rt=c`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
          body: formBody.toString(),
        },
      )

      if (!resp.ok) return { error: `HTTP ${resp.status}` }
      return { rawText: await resp.text() }
    },
    args: [prompt, reqId],
  })

  const result = results[0]?.result as ScriptResult | undefined
  if (!result) throw new Error('Gemini: 执行脚本失败，请确认扩展有 scripting 权限')
  if ('error' in result) {
    if (result.error === 'auth_required') throw new Error('请先在浏览器中登录 gemini.google.com')
    throw new Error(`Gemini 请求失败: ${result.error}`)
  }

  const lines = result.rawText.split('\n')
  let text = ''
  for (let i = 0; i < lines.length; i++) {
    try {
      const data = JSON.parse(lines[i])
      if (!data?.[0]?.[2]) continue
      const pl = JSON.parse(data[0][2]) as unknown[][]
      if (!pl) continue
      const candidates = pl[4] as unknown[][] | undefined
      if (!candidates?.[0]) continue
      const candidate = candidates[0] as unknown[][]
      const t = (candidate[1] as string[])?.[0] ?? (candidate[2] as string[])?.[0]
      // Gemini 每个 chunk 都是累积全量文本，取最长的那个
      if (typeof t === 'string' && t.length > text.length) text = t
    } catch { continue }
  }

  if (!text) throw new Error('Gemini: 无法解析响应，请检查 gemini.google.com 是否正常')
  sendChunk({ text })
  sendChunk({ done: true })
}

// 通过 Cloudflare Worker 代理调用 智谱清言 API（key 在 worker 端注入）
const GLM_PROXY_URL = 'https://model-summary.clouditera.online/'
const GLM_MODEL = 'glm-4-flash'

async function handleGlmStream(
  messages: { role: string; content: string }[],
  signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  const res = await fetch(GLM_PROXY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: GLM_MODEL,
      stream: true,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    }),
    signal,
  })

  if (!res.ok) {
    const txt = await res.text().catch(() => '')
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`)
  }
  if (!res.body) throw new Error('响应体为空')

  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buf = ''
  let gotAny = false

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    for (const raw of lines) {
      const line = raw.trim()
      if (!line.startsWith('data:')) continue
      const payload = line.slice(5).trim()
      if (!payload || payload === '[DONE]') continue
      try {
        const obj = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: string } }>; error?: { message?: string } }
        if (obj.error) throw new Error(obj.error.message ?? JSON.stringify(obj.error))
        const delta = obj.choices?.[0]?.delta?.content ?? ''
        if (delta) {
          gotAny = true
          sendChunk({ text: delta })
        }
      } catch (e) {
        if ((e as Error).message?.includes('error')) throw e
      }
    }
  }

  if (!gotAny) throw new Error('未收到任何内容')
  sendChunk({ done: true })
}


async function handleKimiStream(
  messages: { role: string; content: string }[],
  _signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  let tabs = await chrome.tabs.query({ url: 'https://www.kimi.com/*' })
  if (!tabs.length) tabs = await chrome.tabs.query({ url: 'https://kimi.com/*' })
  if (!tabs.length) tabs = await chrome.tabs.query({ url: 'https://kimi.moonshot.cn/*' })
  if (!tabs.length) {
    const allTabs = await chrome.tabs.query({})
    tabs = allTabs.filter(t => t.url?.includes('kimi.com') || t.url?.includes('moonshot.cn'))
  }
  if (!tabs.length || !tabs[0].id) {
    throw new Error('请先在浏览器中打开并登录 kimi.com，然后重试')
  }
  const tabId = tabs[0].id
  const prompt = messages[messages.length - 1]?.content ?? ''

  type BridgeResult = { content: string } | { error: string }

  // 尝试发消息；若 content script 未注入则先注入再重试
  const tryMessage = (): Promise<BridgeResult> =>
    chrome.tabs.sendMessage(tabId, { type: 'KIMI_BRIDGE_REQUEST', prompt }) as Promise<BridgeResult>

  let result: BridgeResult
  try {
    result = await tryMessage()
  } catch {
    // content script 未运行，尝试重新注入
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content-scripts/content.js'],
      })
      await new Promise(r => setTimeout(r, 300))
      result = await tryMessage()
    } catch (e2) {
      throw new Error(`Kimi: 无法注入页面脚本，请手动刷新 kimi.com 页面后重试。(${String(e2)})`)
    }
  }

  if (!result) throw new Error('Kimi: 内容脚本未返回结果，请刷新 kimi.com 页面后重试')
  if ('error' in result) throw new Error(`Kimi 请求失败: ${result.error}`)

  sendChunk({ text: result.content })
  sendChunk({ done: true })
}



// 通过 Cloudflare Worker 代理调用 DeepSeek API（key 在 worker 端注入）
const DEEPSEEK_PROXY_URL = 'https://model-summary.clouditera.online/deepseek/v1/chat/completions'
const DEEPSEEK_MODEL = 'deepseek-chat'

async function handleDeepseekStream(
  messages: { role: string; content: string }[],
  signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  const res = await fetch(DEEPSEEK_PROXY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: DEEPSEEK_MODEL,
      stream: true,
      messages: messages.map(m => ({ role: m.role, content: m.content })),
    }),
    signal,
  })

  if (!res.ok) {
    const txt = await res.text().catch(() => '')
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`)
  }
  if (!res.body) throw new Error('响应体为空')

  const reader = res.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buf = ''
  let gotAny = false

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    for (const raw of lines) {
      const line = raw.trim()
      if (!line.startsWith('data:')) continue
      const payload = line.slice(5).trim()
      if (!payload || payload === '[DONE]') continue
      try {
        const obj = JSON.parse(payload) as { choices?: Array<{ delta?: { content?: string } }>; error?: { message?: string } }
        if (obj.error) throw new Error(obj.error.message ?? JSON.stringify(obj.error))
        const delta = obj.choices?.[0]?.delta?.content ?? ''
        if (delta) {
          gotAny = true
          sendChunk({ text: delta })
        }
      } catch (e) {
        // 单行解析失败不致命，但带 error 字段时直接抛
        if ((e as Error).message?.includes('error')) throw e
      }
    }
  }

  if (!gotAny) throw new Error('未收到任何内容')
  sendChunk({ done: true })
}
