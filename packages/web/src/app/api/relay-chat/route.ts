import { NextRequest } from 'next/server'
import https from 'node:https'
import http from 'node:http'
import { URL } from 'node:url'
import type { IncomingMessage } from 'node:http'

// 通用中转代理：透传 method、headers、body 到上游，并直接 pipe 响应体。
// 浏览器侧直连第三方中转站会被 CORS 阻挡，统一改走服务端代理。
// 实现注意：Next.js 会 patch 全局 fetch（缓存/隐式头），导致同一台机器、同一字节的
// 请求走 fetch 与走 node:https 上游表现不一致。代理跳必须用 node:https 直发。

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

interface ProxyPayload {
  url: string
  method?: string
  headers?: Record<string, string>
  body?: string | null
}

const FORBIDDEN_REQ_HEADERS = new Set([
  'host', 'connection', 'content-length', 'accept-encoding',
])

function nodeRequest(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: Buffer | undefined,
  signal: AbortSignal,
): Promise<{ status: number; statusText: string; headers: Record<string, string>; stream: IncomingMessage }> {
  return new Promise((resolve, reject) => {
    const u = new URL(url)
    const lib = u.protocol === 'http:' ? http : https
    const req = lib.request(
      {
        protocol: u.protocol,
        hostname: u.hostname,
        port: u.port || (u.protocol === 'http:' ? 80 : 443),
        path: u.pathname + u.search,
        method,
        headers: { ...headers, ...(body ? { 'Content-Length': String(body.length) } : {}) },
      },
      res => {
        const hdrs: Record<string, string> = {}
        for (const [k, v] of Object.entries(res.headers)) {
          if (Array.isArray(v)) hdrs[k] = v.join(', ')
          else if (typeof v === 'string') hdrs[k] = v
        }
        resolve({
          status: res.statusCode ?? 0,
          statusText: res.statusMessage ?? '',
          headers: hdrs,
          stream: res,
        })
      },
    )
    req.on('error', reject)
    signal.addEventListener('abort', () => req.destroy(new Error('aborted')))
    if (body) req.write(body)
    req.end()
  })
}

export async function POST(req: NextRequest) {
  let payload: ProxyPayload
  try {
    payload = await req.json()
  } catch {
    return new Response('Bad Request', { status: 400 })
  }

  if (!payload?.url || typeof payload.url !== 'string') {
    return new Response('Missing url', { status: 400 })
  }
  if (!/^https?:\/\//i.test(payload.url)) {
    return new Response('Invalid url', { status: 400 })
  }

  const headers: Record<string, string> = {}
  for (const [k, v] of Object.entries(payload.headers ?? {})) {
    if (!FORBIDDEN_REQ_HEADERS.has(k.toLowerCase())) headers[k] = v
  }

  const ac = new AbortController()
  req.signal.addEventListener('abort', () => ac.abort())

  const finalMethod = payload.method ?? 'GET'
  const bodyBuf = payload.body != null ? Buffer.from(payload.body, 'utf-8') : undefined

  let upstream: Awaited<ReturnType<typeof nodeRequest>>
  try {
    upstream = await nodeRequest(payload.url, finalMethod, headers, bodyBuf, ac.signal)
  } catch (err) {
    return new Response(
      JSON.stringify({ error: `代理上游请求失败：${(err as Error).message}` }),
      { status: 502, headers: { 'Content-Type': 'application/json' } },
    )
  }

  // 把 Node ReadableStream 包成 Web ReadableStream，交给 Next.js
  const webStream = new ReadableStream<Uint8Array>({
    start(controller) {
      upstream.stream.on('data', chunk => controller.enqueue(new Uint8Array(chunk)))
      upstream.stream.on('end', () => controller.close())
      upstream.stream.on('error', err => controller.error(err))
    },
    cancel() {
      upstream.stream.destroy()
    },
  })

  const resHeaders = new Headers()
  for (const [k, v] of Object.entries(upstream.headers)) {
    const lk = k.toLowerCase()
    if (lk === 'content-encoding' || lk === 'transfer-encoding' || lk === 'content-length') continue
    resHeaders.set(k, v)
  }

  return new Response(webStream, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: resHeaders,
  })
}
