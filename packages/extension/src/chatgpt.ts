/**
 * ChatGPT Web 直连实现
 *
 * 流程（参照 chathub）：
 * 1. GET /api/auth/session → accessToken (JWT)
 * 2. POST /backend-api/sentinel/chat-requirements → sentinelToken + PoW 要求
 * 3. 计算 Proof-of-Work（sha3_512，browser-env 指纹模拟）
 * 4. POST /backend-api/conversation → stream_handoff
 * 5a. GET /backend-api/ces/v1/t/{topicId} → 实时 CES 流式读取（需 credentials:include）
 * 5b. 回退：轮询 GET /backend-api/conversation/{conversationId}
 */
import { sha3_512 } from 'js-sha3'

// ChatGPT 引用标记格式：
//    = 引用开始， = 引用结束， = 引用内分隔符（私用区不可见字符）
//   完整块：...（内含 turn0search0 等可见引用文本）
//   跨 SSE 事件时  可能先到、 滞后，需暂缓发送  之后的内容
//
// 处理策略：
//   1. 移除完整的 ... 块（含内部引用文本）
//   2. 移除孤立的 /，但保留孤立  作为"待关闭"锚点
//   3. 移除 cite.../turn... 模式（针对无标记包裹的旧格式）
//   4. 移除 genui{...} 富文本 widget
function removeCitations(text: string): string {
  return text
    .replace(/【\d+†source】/g, '')
    .replace(/[\s\S]*?/g, '')   // 完整引用块
    .replace(/[]/g, '')           // 孤立结束/分隔符（保留  作锚点）
    .replace(/cite(?:turn[a-z0-9]*)*/gi, '')
    .replace(/(?:turn\d+[a-z]+\d*)+/gi, '')
    .replace(/genui\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}/gi, '')
}

// 若文本末尾存在未关闭的 （引用尚未结束），截断至  前，避免漏出 turn... 片段
function safeToEmit(text: string): string {
  const i = text.lastIndexOf('')
  return i === -1 ? text : text.slice(0, i)
}

export interface ChatGPTChunk {
  delta?: string
  done?: boolean
  error?: string
}

const DEVICE_ID_KEY = 'ma-oai-device-id'
let _deviceId: string | null = null

async function getDeviceId(): Promise<string> {
  if (_deviceId) return _deviceId
  const result = await chrome.storage.local.get(DEVICE_ID_KEY)
  if (result[DEVICE_ID_KEY]) {
    _deviceId = result[DEVICE_ID_KEY] as string
    return _deviceId
  }
  _deviceId = crypto.randomUUID()
  await chrome.storage.local.set({ [DEVICE_ID_KEY]: _deviceId })
  return _deviceId
}

// 模拟浏览器指纹（service worker 无 screen/navigator，使用稳定的固定值）
function buildProofConfig(counter: number): unknown[] {
  return [
    // hardwareConcurrency + screen.width + screen.height (typical values)
    8 + 1920 + 1080,
    new Date().toString(),
    // performance.memory.jsHeapSizeLimit (typical)
    2172649472,
    counter,
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    '',
    '',
    'zh-CN',
    'zh-CN,zh',
    0,
  ]
}

async function computeEasyProofToken(): Promise<string> {
  const seed = String(Math.random())
  for (let i = 0; i < 200000; i++) {
    const data = btoa(unescape(encodeURIComponent(JSON.stringify(buildProofConfig(i)))))
    if (sha3_512(seed + data)[0] <= '0') {
      return 'gAAAAAC' + data
    }
  }
  return 'gAAAAAC' + btoa(seed)
}

async function computeProofToken(seed: string, difficulty: string): Promise<string> {
  for (let i = 0; i < 500000; i++) {
    const data = btoa(unescape(encodeURIComponent(JSON.stringify(buildProofConfig(i)))))
    if (sha3_512(seed + data).slice(0, difficulty.length) <= difficulty) {
      return 'gAAAAAB' + data
    }
  }
  return 'gAAAAABwQ8Lk5FbGpA2NcR9dShT6gYjU7VxZ4D' + btoa(seed)
}

// 缓存 accessToken，避免每次都重新获取
let _accessToken: string | null = null
let _accessTokenExpiry = 0

async function getAccessToken(): Promise<string> {
  if (_accessToken && Date.now() < _accessTokenExpiry) return _accessToken

  const resp = await fetch('https://chatgpt.com/api/auth/session', {
    credentials: 'include',
  })
  if (resp.status === 403) throw new Error('ChatGPT: Cloudflare 拦截，请在浏览器访问 chatgpt.com 完成验证后重试')
  if (!resp.ok) throw new Error(`ChatGPT: 获取 session 失败 (${resp.status})`)

  const data = await resp.json().catch(() => ({}))
  if (!data.accessToken) throw new Error('ChatGPT: 未登录，请先在浏览器访问 chatgpt.com 登录')

  _accessToken = data.accessToken as string
  // token 有效期约 1 小时，提前 5 分钟过期
  _accessTokenExpiry = Date.now() + 55 * 60 * 1000
  return _accessToken
}

function invalidateToken() {
  _accessToken = null
  _accessTokenExpiry = 0
}


async function getSentinelAndPoW(token: string, deviceId: string): Promise<{
  sentinelToken: string
  proofToken?: string
}> {
  const easyToken = await computeEasyProofToken()
  const resp = await fetch('https://chatgpt.com/backend-api/sentinel/chat-requirements', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'Oai-Device-Id': deviceId,
      'Oai-Language': 'zh-CN',
    },
    credentials: 'include',
    body: JSON.stringify({ p: easyToken }),
  })

  if (resp.status === 401) { invalidateToken(); throw new Error('ChatGPT: 认证失效，请重新登录') }
  if (resp.status === 403) { invalidateToken(); throw new Error('ChatGPT: 请在浏览器访问 chatgpt.com 通过 Cloudflare 验证') }

  const req = await resp.json()
  const sentinelToken: string = req.token

  let proofToken: string | undefined
  if (req.proofofwork?.required) {
    proofToken = await computeProofToken(req.proofofwork.seed, req.proofofwork.difficulty)
  }

  return { sentinelToken, proofToken }
}

async function sendConversationRequest(
  token: string,
  deviceId: string,
  sentinelToken: string,
  proofToken: string | undefined,
  messages: { role: string; content: string }[],
  conversationId: string | undefined,
  lastMessageId: string | undefined,
  signal: AbortSignal,
): Promise<Response> {
  const resp = await fetch('https://chatgpt.com/backend-api/conversation', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'Oai-Device-Id': deviceId,
      'Oai-Language': 'zh-CN',
      'Openai-Sentinel-Chat-Requirements-Token': sentinelToken,
      ...(proofToken ? { 'Openai-Sentinel-Proof-Token': proofToken } : {}),
    },
    credentials: 'include',
    signal,
    body: JSON.stringify({
      action: 'next',
      messages: [
        {
          id: crypto.randomUUID(),
          author: { role: 'user' },
          content: {
            content_type: 'text',
            parts: [messages[messages.length - 1]?.content ?? ''],
          },
        },
      ],
      model: 'auto',
      conversation_id: conversationId,
      parent_message_id: lastMessageId ?? crypto.randomUUID(),
      conversation_mode: { kind: 'primary_assistant' },
      force_use_sse: true,
      history_and_training_disabled: false,
    }),
  })

  if (resp.status === 401) { invalidateToken(); throw new Error('ChatGPT: 认证失效，请重新登录') }
  if (resp.status === 403) { invalidateToken(); throw new Error('ChatGPT: 请求被拒绝，请在浏览器访问 chatgpt.com 通过验证') }
  if (!resp.ok) throw new Error(`ChatGPT: 请求失败 (${resp.status})`)

  return resp
}

/**
 * 读取初始 SSE 响应，兼容两种格式：
 * - 旧格式：直接在此流中输出 assistant 消息内容，读完即结束
 * - 新格式：收到 stream_handoff 事件，后续通过 CES/polling 获取内容
 */
async function readInitialSSE(
  resp: Response,
  onChunk: (c: ChatGPTChunk) => void,
): Promise<{
  completed: boolean
  topicId: string | null
  conversationId: string | null
}> {
  const reader = resp.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let accText = ''
  let cleanAccText = ''
  let conversationId: string | null = null
  let topicId: string | null = null
  let gotHandoff = false
  let sentDone = false

  const sendDoneOnce = () => {
    if (!sentDone) { sentDone = true; onChunk({ done: true }) }
  }

  // 统一发送函数：用 safeToEmit 暂缓未关闭的  块，避免 turn... 片段泄漏
  const emitDelta = (newText: string) => {
    const cleanNew = removeCitations(newText)
    const safeNew = safeToEmit(cleanNew)
    accText = newText

    if (safeNew.startsWith(cleanAccText)) {
      const delta = safeNew.slice(cleanAccText.length)
      if (delta) {
        cleanAccText = safeNew
        onChunk({ delta })
      }
    } else {
      // 引用被清除导致文本回退，重置基线但不重复发送
      cleanAccText = safeNew
    }
  }

  try {
    outer: while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      let boundary: number
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const message = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)

        for (const line of message.split('\n')) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()

          if (!data) continue
          if (data === '[DONE]') {
            sendDoneOnce()
            break outer
          }

          try {
            const d = JSON.parse(data)

            if (d.type === 'stream_handoff') {
              gotHandoff = true
              conversationId = d.conversation_id ?? conversationId
              topicId =
                d.options?.find((o: { type: string; topic_id?: string }) => o.type === 'resume_sse_endpoint')?.topic_id ??
                d.options?.find((o: { type: string; topic_id?: string }) => o.type === 'subscribe_ws_topic')?.topic_id ??
                null
              break outer
            }

            if (d.type === 'resume_conversation_token' && d.conversation_id) {
              conversationId = d.conversation_id
            }

            if (d.conversation_id) conversationId = d.conversation_id

            if (d.message?.author?.role === 'assistant') {
              const content = d.message.content
              if (
                content?.content_type === 'text' &&
                Array.isArray(content.parts) &&
                typeof content.parts[0] === 'string'
              ) {
                emitDelta(content.parts[0] as string)
              }
              if (d.message.status === 'finished_successfully' && accText) {
                sendDoneOnce()
                break outer
              }
            }
          } catch { /* skip malformed */ }
        }
      }
    }
  } finally {
    reader.releaseLock()
  }

  if (!gotHandoff && accText) sendDoneOnce()

  return {
    completed: sentDone,
    topicId,
    conversationId,
  }
}

// CES 实时流式读取
async function readCESStream(
  topicId: string,
  conversationId: string,
  signal: AbortSignal,
  token: string,
  deviceId: string,
  knownIds: Set<string>,
  onChunk: (c: ChatGPTChunk) => void,
): Promise<boolean> {
  const url = `https://chatgpt.com/backend-api/ces/v1/t/${topicId}`

  let resp: Response
  try {
    resp = await fetch(url, {
      headers: {
        Accept: 'text/event-stream',
        Authorization: `Bearer ${token}`,
        'Oai-Device-Id': deviceId,
      },
      credentials: 'include',
      signal,
    })
  } catch {
    return false
  }

  if (!resp.ok) return false

  const reader = resp.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let accText = ''
  let cleanAccText = ''
  let sentDone = false

  const sendDoneOnce = () => {
    if (!sentDone) { sentDone = true; onChunk({ done: true }) }
  }

  const emitCleanDelta = (newRawText: string) => {
    const cleanNew = removeCitations(newRawText)
    const safeNew = safeToEmit(cleanNew)
    accText = newRawText  // 始终更新原始追踪，避免引用跨 chunk 时 base 陈旧

    if (safeNew.startsWith(cleanAccText)) {
      const delta = safeNew.slice(cleanAccText.length)
      if (delta) {
        cleanAccText = safeNew
        onChunk({ delta })
      }
    } else {
      // 引用清除导致回退，重置基线
      cleanAccText = safeNew
    }
  }

  try {
    outer: while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      let boundary: number
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const message = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)

        for (const line of message.split('\n')) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (!data) continue
          if (data === '[DONE]') {
            sendDoneOnce()
            break outer
          }

          try {
            const d = JSON.parse(data)
            if (d.p !== undefined && d.o !== undefined) {
              if (
                typeof d.p === 'string' &&
                d.p.includes('/message/content/parts/') &&
                d.o === 'append' &&
                typeof d.v === 'string'
              ) {
                emitCleanDelta(accText + d.v)
              } else if (d.p === '' && d.v?.conversation_id) {
                if (d.v?.message?.id) knownIds.add(d.v.message.id)
                const parts = d.v?.message?.content?.parts
                if (Array.isArray(parts) && typeof parts[0] === 'string' && parts[0]) {
                  emitCleanDelta(parts[0] as string)
                }
              }
              continue
            }

            // 完整消息格式
            if (d.message?.author?.role === 'assistant' || d.message?.author?.role === 'tool') {
              const content = d.message.content
              if (
                content?.content_type === 'text' &&
                Array.isArray(content.parts) &&
                typeof content.parts[0] === 'string'
              ) {
                emitCleanDelta(content.parts[0] as string)
                if (d.message.id) knownIds.add(d.message.id)
              }
              if (d.message.status === 'finished_successfully') {
                sendDoneOnce()
                break outer
              }
            }
          } catch { /* skip malformed */ }
        }
      }
    }
  } finally {
    reader.releaseLock()
  }

  sendDoneOnce()
  return true
}

// 轮询回退（当 CES 失败时）
async function pollConversation(
  conversationId: string,
  token: string,
  deviceId: string,
  signal: AbortSignal,
  knownIds: Set<string>,
  onChunk: (c: ChatGPTChunk) => void,
): Promise<void> {
  const maxAttempts = 120
  let lastCleanText = ''

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (signal.aborted) return

    const delay = attempt < 3 ? 500 : attempt < 10 ? 1000 : 2000
    await new Promise(r => setTimeout(r, delay))

    let resp: Response
    try {
      resp = await fetch(`https://chatgpt.com/backend-api/conversation/${conversationId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Oai-Device-Id': deviceId,
        },
        credentials: 'include',
        signal,
      })
    } catch {
      continue
    }

    if (!resp.ok) continue

    const data = await resp.json()
    const mapping: Record<string, { message?: {
      id: string
      author: { role: string }
      content?: { content_type: string; parts?: unknown[] }
      status?: string
      end_turn?: boolean
    } }> = data.mapping ?? {}

    let latestMsg: NonNullable<(typeof mapping)[string]['message']> | null = null
    for (const node of Object.values(mapping)) {
      const msg = node.message
      if (!msg) continue
      if (msg.author?.role !== 'assistant') continue
      if (knownIds.has(msg.id)) continue
      latestMsg = msg
    }

    if (!latestMsg) continue

    const parts = latestMsg.content?.parts
    const text = Array.isArray(parts) ? parts.filter((p): p is string => typeof p === 'string').join('') : ''
    const cleanText = safeToEmit(removeCitations(text))
    if (cleanText && cleanText !== lastCleanText) {
      const delta = cleanText.startsWith(lastCleanText) ? cleanText.slice(lastCleanText.length) : cleanText
      if (delta) onChunk({ delta })
      lastCleanText = cleanText
    }

    if (latestMsg.status === 'finished_successfully' || latestMsg.end_turn === true) {
      knownIds.add(latestMsg.id)
      onChunk({ done: true })
      return
    }
  }

  throw new Error('ChatGPT: 轮询超时，未能获取到响应')
}

export async function chatGPTStream(
  messages: { role: string; content: string }[],
  signal: AbortSignal,
  onChunk: (c: ChatGPTChunk) => void,
): Promise<void> {
  const token = await getAccessToken()
  const deviceId = await getDeviceId()
  const knownIds = new Set<string>()

  const { sentinelToken, proofToken } = await getSentinelAndPoW(token, deviceId)
  const initResp = await sendConversationRequest(
    token, deviceId, sentinelToken, proofToken,
    messages, undefined, undefined, signal,
  )

  const { completed, topicId, conversationId } = await readInitialSSE(initResp, onChunk)
  if (completed) return

  if (topicId && conversationId) {
    const ok = await readCESStream(topicId, conversationId, signal, token, deviceId, knownIds, onChunk)
    if (ok) return
  }

  if (conversationId) {
    await pollConversation(conversationId, token, deviceId, signal, knownIds, onChunk)
    return
  }

  throw new Error('ChatGPT: 未能获取响应，请确认已在浏览器登录 chatgpt.com')
}
