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
    if (modelId === 'web:glm') {
      const tabs = await chrome.tabs.query({ url: 'https://chatglm.cn/*' })
      if (!tabs.length || !tabs[0].id) return false
      const results = await chrome.scripting.executeScript({
        target: { tabId: tabs[0].id },
        world: 'MAIN',
        func: () => !!(
          localStorage.getItem('chatglm_user') ||
          localStorage.getItem('userInfo') ||
          localStorage.getItem('token') ||
          document.cookie.includes('chatglm_token')
        ),
      })
      return !!(results[0]?.result)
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
    } else if (modelId === 'web:qwen') {
      await handleQwenStream(messages, ac.signal, sendChunk)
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

async function handleGlmStream(
  messages: { role: string; content: string }[],
  signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  const tabs = await chrome.tabs.query({ url: 'https://chatglm.cn/*' })
  if (!tabs.length || !tabs[0].id) {
    throw new Error('请先在浏览器中打开并登录 chatglm.cn，然后重试')
  }
  const tabId = tabs[0].id
  const prompt = messages[messages.length - 1]?.content ?? ''
  const reqId = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)

  // Phase 1: 同步获取登录凭证（短暂执行，不涉及流式请求）
  type Creds = { token: string; deviceId: string; expGroups: string; assistantId: string } | { error: string }
  const credsResults = await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: () => {
      const cookieMatch = document.cookie.match(/(?:^|;\s*)chatglm_token=([^;]+)/)
      if (!cookieMatch) return { error: '未找到登录 token，请确认已登录 chatglm.cn' }
      const token = decodeURIComponent(cookieMatch[1])
      const deviceId = (localStorage.getItem('chatglm-deid') as string | null) ?? ''
      const expGroups = (localStorage.getItem('trialGroup') as string | null) ?? ''
      let assistantId = '65940acff94777010aa6b796'
      for (const e of performance.getEntriesByType('resource')) {
        const m = e.name.match(/welcome_info\/([a-f0-9]{24})/)
        if (m) { assistantId = m[1]; break }
      }
      return { token, deviceId, expGroups, assistantId }
    },
  })
  const creds = credsResults[0]?.result as Creds | undefined
  if (!creds) throw new Error('GLM: 无法获取登录信息，请确认扩展有 scripting 权限')
  if ('error' in creds) throw new Error('GLM: ' + creds.error)

  // Phase 2: fire-and-forget 流式执行，每个 chunk 通过 window.postMessage → content script → background 传递
  chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: (userPrompt, rid, token, deviceId, expGroups, assistantId) => {
      const post = (data: Record<string, unknown>) =>
        window.postMessage({ type: 'GLM_STREAM_CHUNK', ...data }, '*')

      const computeTs = () => {
        const A = Date.now().toString()
        const e = A.length
        const n = A.split('').map(Number)
        const sum = n.reduce((a, b) => a + b, 0)
        const i = sum - n[e - 2]
        return A.substring(0, e - 2) + (i % 10) + A.substring(e - 1, e)
      }

      const md5 = (str: string): string => {
        const RL = (n: number, c: number) => (n << c) | (n >>> (32 - c))
        const add = (x: number, y: number) => { const l = (x & 65535) + (y & 65535), m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 65535) }
        const F = (b: number, c: number, d: number) => (b & c) | (~b & d)
        const G = (b: number, c: number, d: number) => (b & d) | (c & ~d)
        const H = (b: number, c: number, d: number) => b ^ c ^ d
        const I = (b: number, c: number, d: number) => c ^ (b | ~d)
        const ff = (a: number, b: number, c: number, d: number, x: number, s: number, t: number) => add(RL(add(add(a, F(b, c, d)), add(x, t)), s), b)
        const gg = (a: number, b: number, c: number, d: number, x: number, s: number, t: number) => add(RL(add(add(a, G(b, c, d)), add(x, t)), s), b)
        const hh = (a: number, b: number, c: number, d: number, x: number, s: number, t: number) => add(RL(add(add(a, H(b, c, d)), add(x, t)), s), b)
        const ii = (a: number, b: number, c: number, d: number, x: number, s: number, t: number) => add(RL(add(add(a, I(b, c, d)), add(x, t)), s), b)
        const hex = (n: number) => { let s = ''; for (let j = 0; j < 4; j++) s += ('0' + ((n >> (j * 8)) & 0xff).toString(16)).slice(-2); return s }
        let msg = ''
        for (let i = 0; i < str.length; i++) {
          const ch = str.charCodeAt(i)
          if (ch < 128) msg += String.fromCharCode(ch)
          else if (ch < 2048) msg += String.fromCharCode((ch >> 6) | 192, (ch & 63) | 128)
          else msg += String.fromCharCode((ch >> 12) | 224, ((ch >> 6) & 63) | 128, (ch & 63) | 128)
        }
        const len = msg.length
        const words: number[] = []
        for (let i = 0; i < len; i++) words[i >> 2] = (words[i >> 2] || 0) | (msg.charCodeAt(i) << ((i % 4) * 8))
        words[len >> 2] |= 0x80 << ((len % 4) * 8)
        words[((len + 8) >> 6 << 4) + 14] = len * 8
        let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878
        for (let i = 0; i < words.length; i += 16) {
          const aa = a, bb = b, cc = c, dd = d
          a = ff(a,b,c,d,words[i+0],7,-680876936); d = ff(d,a,b,c,words[i+1],12,-389564586); c = ff(c,d,a,b,words[i+2],17,606105819); b = ff(b,c,d,a,words[i+3],22,-1044525330)
          a = ff(a,b,c,d,words[i+4],7,-176418897); d = ff(d,a,b,c,words[i+5],12,1200080426); c = ff(c,d,a,b,words[i+6],17,-1473231341); b = ff(b,c,d,a,words[i+7],22,-45705983)
          a = ff(a,b,c,d,words[i+8],7,1770035416); d = ff(d,a,b,c,words[i+9],12,-1958414417); c = ff(c,d,a,b,words[i+10],17,-42063); b = ff(b,c,d,a,words[i+11],22,-1990404162)
          a = ff(a,b,c,d,words[i+12],7,1804603682); d = ff(d,a,b,c,words[i+13],12,-40341101); c = ff(c,d,a,b,words[i+14],17,-1502002290); b = ff(b,c,d,a,words[i+15],22,1236535329)
          a = gg(a,b,c,d,words[i+1],5,-165796510); d = gg(d,a,b,c,words[i+6],9,-1069501632); c = gg(c,d,a,b,words[i+11],14,643717713); b = gg(b,c,d,a,words[i+0],20,-373897302)
          a = gg(a,b,c,d,words[i+5],5,-701558691); d = gg(d,a,b,c,words[i+10],9,38016083); c = gg(c,d,a,b,words[i+15],14,-660478335); b = gg(b,c,d,a,words[i+4],20,-405537848)
          a = gg(a,b,c,d,words[i+9],5,568446438); d = gg(d,a,b,c,words[i+14],9,-1019803690); c = gg(c,d,a,b,words[i+3],14,-187363961); b = gg(b,c,d,a,words[i+8],20,1163531501)
          a = gg(a,b,c,d,words[i+13],5,-1444681467); d = gg(d,a,b,c,words[i+2],9,-51403784); c = gg(c,d,a,b,words[i+7],14,1735328473); b = gg(b,c,d,a,words[i+12],20,-1926607734)
          a = hh(a,b,c,d,words[i+5],4,-378558); d = hh(d,a,b,c,words[i+8],11,-2022574463); c = hh(c,d,a,b,words[i+11],16,1839030562); b = hh(b,c,d,a,words[i+14],23,-35309556)
          a = hh(a,b,c,d,words[i+1],4,-1530992060); d = hh(d,a,b,c,words[i+4],11,1272893353); c = hh(c,d,a,b,words[i+7],16,-155497632); b = hh(b,c,d,a,words[i+10],23,-1094730640)
          a = hh(a,b,c,d,words[i+13],4,681279174); d = hh(d,a,b,c,words[i+0],11,-358537222); c = hh(c,d,a,b,words[i+3],16,-722521979); b = hh(b,c,d,a,words[i+6],23,76029189)
          a = hh(a,b,c,d,words[i+9],4,-640364487); d = hh(d,a,b,c,words[i+12],11,-421815835); c = hh(c,d,a,b,words[i+15],16,530742520); b = hh(b,c,d,a,words[i+2],23,-995338651)
          a = ii(a,b,c,d,words[i+0],6,-198630844); d = ii(d,a,b,c,words[i+7],10,1126891415); c = ii(c,d,a,b,words[i+14],15,-1416354905); b = ii(b,c,d,a,words[i+5],21,-57434055)
          a = ii(a,b,c,d,words[i+12],6,1700485571); d = ii(d,a,b,c,words[i+3],10,-1894986606); c = ii(c,d,a,b,words[i+10],15,-1051523); b = ii(b,c,d,a,words[i+1],21,-2054922799)
          a = ii(a,b,c,d,words[i+8],6,1873313359); d = ii(d,a,b,c,words[i+15],10,-30611744); c = ii(c,d,a,b,words[i+6],15,-1560198380); b = ii(b,c,d,a,words[i+13],21,1309151649)
          a = ii(a,b,c,d,words[i+4],6,-145523070); d = ii(d,a,b,c,words[i+11],10,-1120210379); c = ii(c,d,a,b,words[i+2],15,718787259); b = ii(b,c,d,a,words[i+9],21,-343485551)
          a = add(a,aa); b = add(b,bb); c = add(c,cc); d = add(d,dd)
        }
        return hex(a) + hex(b) + hex(c) + hex(d)
      }

      void (async () => {
        try {
          const xNonce = crypto.randomUUID().replace(/-/g, '')
          const ts = computeTs()
          const xReqId = crypto.randomUUID().replace(/-/g, '')
          const sign = md5(ts + '-' + xNonce + '-' + '8a1317a7468aa3ad86e997d08f3f31cb')

          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            'Accept': 'text/event-stream',
            'Authorization': 'Bearer ' + token,
            'App-Name': 'chatglm',
            'X-Lang': 'zh',
            'X-Device-Id': deviceId,
            'X-App-Platform': 'pc',
            'X-App-Version': '0.0.1',
            'X-App-fr': 'default',
            'X-Request-Id': xReqId,
            'X-Exp-Groups': expGroups,
            'X-Device-Model': '',
            'X-Device-Brand': '',
            'X-Timestamp': ts,
            'X-Nonce': xNonce,
            'X-Sign': sign,
          }

          // 创建会话
          let convId = ''
          try {
            const cr = await fetch('/chatglm/mainchat-api/conversation/create', {
              method: 'POST', credentials: 'include',
              headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
              body: JSON.stringify({}),
            })
            if (cr.ok) {
              const cd = await cr.json().catch(() => ({})) as Record<string, Record<string, string>>
              convId = cd?.data?.conversation_id ?? cd?.data?.id ?? ''
            }
          } catch (_) { /* ignore */ }

          const resp = await fetch('/chatglm/backend-api/assistant/stream', {
            method: 'POST', credentials: 'include',
            headers,
            body: JSON.stringify({
              assistant_id: assistantId,
              conversation_id: convId,
              project_id: '',
              chat_type: 'user_chat',
              meta_data: {
                cogview: { rm_label_watermark: false },
                is_test: false, input_question_type: 'xxxx',
                channel: '', draft_id: '', chat_mode: 'zero',
                is_networking: false, quote_log_id: '', platform: 'pc',
              },
              messages: [{ role: 'user', content: [{ type: 'text', text: userPrompt }] }],
            }),
          })

          if (!resp.ok) {
            const t = await resp.text().catch(() => '')
            post({ reqId: rid, error: 'stream HTTP ' + resp.status + ': ' + t.slice(0, 300) })
            return
          }

          const reader = resp.body!.getReader()
          const decoder = new TextDecoder()
          let buf = ''

          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            buf += decoder.decode(value, { stream: true })
            const lines = buf.split('\n')
            buf = lines.pop() ?? ''
            for (const line of lines) {
              if (!line.startsWith('data:')) continue
              const raw = line.slice(5).trim()
              if (!raw || raw === '[DONE]') continue
              try {
                const d = JSON.parse(raw) as Record<string, unknown>
                const choices = d.choices as Array<{ delta?: { content?: unknown } }> | undefined
                const delta = choices?.[0]?.delta?.content
                if (typeof delta === 'string' && delta) {
                  post({ reqId: rid, text: delta })
                } else if (Array.isArray(delta)) {
                  for (const p of delta as Array<Record<string, string>>) {
                    const t = p?.text ?? p?.content ?? ''
                    if (t) post({ reqId: rid, text: t })
                  }
                }
                if (d.event === 'add' && typeof d.text === 'string') post({ reqId: rid, text: d.text })
              } catch (_) { /* ignore */ }
            }
          }
          post({ reqId: rid, done: true })
        } catch (e) {
          post({ reqId: rid, error: 'exception: ' + String(e) })
        }
      })()
    },
    args: [prompt, reqId, creds.token, creds.deviceId, creds.expGroups, creds.assistantId],
  }).catch(() => {})

  // Phase 3: 等待 content script 中继的 GLM_STREAM_CHUNK 消息
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.runtime.onMessage.removeListener(listener)
      reject(new Error('GLM: 请求超时（90秒）'))
    }, 90000)

    const onAbort = () => {
      clearTimeout(timer)
      chrome.runtime.onMessage.removeListener(listener)
      sendChunk({ done: true })
      resolve()
    }
    signal.addEventListener('abort', onAbort, { once: true })

    const listener = (msg: unknown) => {
      const m = msg as { type?: string; reqId?: string; text?: string; done?: boolean; error?: string }
      if (m?.type !== 'GLM_STREAM_CHUNK' || m.reqId !== reqId) return false
      if (m.error) {
        clearTimeout(timer)
        signal.removeEventListener('abort', onAbort)
        chrome.runtime.onMessage.removeListener(listener)
        reject(new Error('GLM 请求失败: ' + m.error))
        return false
      }
      if (m.text) sendChunk({ text: m.text })
      if (m.done) {
        clearTimeout(timer)
        signal.removeEventListener('abort', onAbort)
        chrome.runtime.onMessage.removeListener(listener)
        sendChunk({ done: true })
        resolve()
      }
      return false
    }
    chrome.runtime.onMessage.addListener(listener)
  })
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

let _qwenSessionId: string | null = null

async function handleQwenStream(
  messages: { role: string; content: string }[],
  _signal: AbortSignal,
  sendChunk: (c: Omit<WebChatChunk, 'type' | 'requestId'>) => void,
) {
  let tabs = await chrome.tabs.query({ url: 'https://chat.qwen.ai/*' })
  if (!tabs.length) tabs = await chrome.tabs.query({ url: 'https://tongyi.aliyun.com/*' })
  if (!tabs.length || !tabs[0].id) {
    throw new Error('请先在浏览器中打开并登录 chat.qwen.ai，然后重试')
  }
  const tabId = tabs[0].id
  const prompt = messages[messages.length - 1]?.content ?? ''

  type ScriptResult = { content: string; sessionId: string } | { error: string; debug?: string }

  const results = await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: async (userPrompt: string, cachedSessionId: string) => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        }

        // 1. 从会话列表取第一个 chat_id（使用缓存避免重复请求）
        let sessionId = cachedSessionId
        if (!sessionId) {
          try {
            const r = await fetch('/api/v2/chats/?page=1&exclude_project=true', { credentials: 'include' })
            if (r.ok) {
              const d = await r.json()
              const items: { id?: string }[] = d?.data ?? []
              sessionId = items[0]?.id ?? ''
            }
          } catch { /* ignore */ }
          if (!sessionId) return { error: '无法获取会话列表，请确认已在 chat.qwen.ai 登录' }
        }
        const parentId = null

        const msgId = crypto.randomUUID()
        const ts = Math.floor(Date.now() / 1000)
        const requestBody = {
          stream: true,
          version: '2.1',
          incremental_output: true,
          chat_id: sessionId,
          chat_mode: 'normal',
          model: 'qwen3.6-plus',
          parent_id: parentId,
          timestamp: ts,
          messages: [{
            fid: msgId,
            parentId: parentId,            childrenIds: [],
            role: 'user',
            content: userPrompt,
            user_action: 'chat',
            files: [],
            timestamp: ts,
            models: ['qwen3.6-plus'],
            chat_type: 't2t',
            feature_config: {
              thinking_enabled: false,
              output_schema: 'phase',
              research_mode: 'normal',
              auto_thinking: false,
              thinking_mode: 'off',
              thinking_format: 'summary',
              auto_search: false,
            },
            extra: { meta: { subChatType: 't2t' } },
            sub_chat_type: 't2t',
            parent_id: parentId,
          }],
        }

        // 2. 发送消息
        const controller = new AbortController()
        const tid = setTimeout(() => controller.abort(), 30000)
        let compResp: Response
        try {
          compResp = await fetch(`/api/v2/chat/completions?chat_id=${encodeURIComponent(sessionId)}`, {
            method: 'POST', credentials: 'include', headers,
            body: JSON.stringify(requestBody),
            signal: controller.signal,
          })
        } catch (e) {
          clearTimeout(tid)
          return { error: `fetch失败: ${String(e)}`, debug: `sessionId:${sessionId}` }
        }
        clearTimeout(tid)
        if (!compResp.ok) {
          const t = await compResp.text().catch(() => '')
          return { error: `HTTP ${compResp.status}`, debug: `sessionId:${sessionId} | ${t.slice(0, 150)}` }
        }

        // 3. 读取响应
        let content = ''
        let rawDebug = ''
        const reader = compResp.body!.getReader()
        const decoder = new TextDecoder()
        let buf = ''
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          const chunk = decoder.decode(value, { stream: true })
          buf += chunk
          if (rawDebug.length < 400) rawDebug += chunk
        }

        // 检测是否为纯 JSON 错误响应（非 SSE）
        const trimmed = buf.trim()
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
          try {
            const j = JSON.parse(trimmed)
            if (j.success === false || j.error || j.code) {
              const msg = j.data?.details ?? j.data?.code ?? j.message ?? j.error ?? JSON.stringify(j).slice(0, 100)
              return { error: `API错误: ${msg}`, debug: `sessionId:${sessionId}` }
            }
          } catch { /* not json, continue */ }
        }

        // SSE 解析
        for (const line of buf.split('\n')) {
          if (!line.startsWith('data:')) continue
          const raw = line.slice(5).trim()
          if (!raw || raw === '[DONE]') continue
          try {
            const d = JSON.parse(raw)
            if (d.success === false) {
              const msg = d.data?.details ?? d.data?.code ?? ''
              return { error: `API错误: ${msg}`, debug: `sessionId:${sessionId}` }
            }
            const deltaObj = d.choices?.[0]?.delta
            if (deltaObj?.content && (!deltaObj.phase || deltaObj.phase === 'answer')) {
              content += deltaObj.content
            }
          } catch { /* ignore */ }
        }

        if (!content) return { error: '流中未获取到内容', debug: `sessionId:${sessionId} raw:${rawDebug.slice(0, 300)}` }
        return { content, sessionId }
      } catch (e) {
        return { error: `exception: ${String(e)}` }
      }
    },
    args: [prompt, _qwenSessionId ?? ''],
  })

  const result = results[0]?.result as ScriptResult | undefined
  if (!result) throw new Error('通义千问: 执行脚本失败')
  if ('error' in result) {
    const debug = result.debug ? `\n调试信息: ${result.debug}` : ''
    throw new Error(`通义千问请求失败: ${result.error}${debug}`)
  }

  // 缓存 sessionId 供下次使用
  _qwenSessionId = result.sessionId

  sendChunk({ text: result.content })
  sendChunk({ done: true })
}
