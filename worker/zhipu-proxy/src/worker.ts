const ZHIPU_API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
const DEEPSEEK_API_BASE = 'https://api.deepseek.com'
const QWEN_API_BASE = 'https://dashscope.aliyuncs.com/compatible-mode'

export interface Env {
  ZHIPU_API_KEY: string
  DEEPSEEK_API_KEY: string
  QWEN_API_KEY: string
}

type Route =
  | { kind: 'zhipu' }
  | { kind: 'deepseek'; path: string }
  | { kind: 'qwen'; path: string }
  | null

function pickRoute(url: URL): Route {
  const p = url.pathname
  if (p === '/' || p === '' || p === '/zhipu' || p === '/zhipu/v1/chat/completions') {
    return { kind: 'zhipu' }
  }
  if (p.startsWith('/deepseek/')) {
    const path = p.slice('/deepseek'.length)
    return { kind: 'deepseek', path }
  }
  if (p.startsWith('/qwen/')) {
    const path = p.slice('/qwen'.length)
    return { kind: 'qwen', path }
  }
  return null
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const cors = buildCors(req)

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors })

    // 仅允许浏览器扩展来源调用，防止公网随意刷量
    const origin = req.headers.get('Origin') ?? ''
    if (!origin.startsWith('chrome-extension://') && !origin.startsWith('moz-extension://')) {
      return new Response('Forbidden', { status: 403, headers: cors })
    }

    const url = new URL(req.url)
    const route = pickRoute(url)
    if (!route) return new Response('Not Found', { status: 404, headers: cors })

    if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: cors })

    if (route.kind === 'zhipu') {
      return proxy(req, ZHIPU_API_URL, env.ZHIPU_API_KEY, 'ZHIPU_API_KEY', cors)
    }
    if (route.kind === 'deepseek') {
      const upstreamUrl = DEEPSEEK_API_BASE + route.path + url.search
      return proxy(req, upstreamUrl, env.DEEPSEEK_API_KEY, 'DEEPSEEK_API_KEY', cors)
    }
    // qwen
    const upstreamUrl = QWEN_API_BASE + route.path + url.search
    return proxy(req, upstreamUrl, env.QWEN_API_KEY, 'QWEN_API_KEY', cors)
  },
}

async function proxy(
  req: Request,
  upstreamUrl: string,
  apiKey: string | undefined,
  keyName: string,
  cors: Record<string, string>,
): Promise<Response> {
  if (!apiKey) {
    return new Response(`Server not configured: missing ${keyName}`, { status: 500, headers: cors })
  }

  let body: ArrayBuffer
  try { body = await req.arrayBuffer() } catch {
    return new Response('Bad Request', { status: 400, headers: cors })
  }

  const upstream = await fetch(upstreamUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'Accept': 'text/event-stream',
    },
    body,
  })

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      ...cors,
      'Content-Type': upstream.headers.get('Content-Type') ?? 'text/event-stream',
      'Cache-Control': 'no-cache',
    },
  })
}

function buildCors(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  }
}
