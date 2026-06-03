/**
 * 把 RelayProvider / CloudRouterProvider 内部的 fetch 替换为通过
 * Next.js 服务端代理 (/api/relay-chat) 转发，绕过浏览器跨域。
 */
import { setRelayFetch, setCloudRouterFetch } from '@model-arena/core'

function headersToRecord(input: HeadersInit | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!input) return out
  if (input instanceof Headers) {
    input.forEach((v, k) => { out[k] = v })
  } else if (Array.isArray(input)) {
    for (const [k, v] of input) out[k] = v
  } else {
    Object.assign(out, input)
  }
  return out
}

async function bodyToString(body: BodyInit | null | undefined): Promise<string | null> {
  if (body == null) return null
  if (typeof body === 'string') return body
  if (body instanceof ArrayBuffer) return new TextDecoder().decode(body)
  if (ArrayBuffer.isView(body)) return new TextDecoder().decode(body)
  if (body instanceof Blob) return await body.text()
  return String(body)
}

async function proxyFetch(input: string, init: RequestInit): Promise<Response> {
  const headers = headersToRecord(init.headers)
  const body = await bodyToString(init.body)
  return fetch('/api/relay-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: input,
      method: init.method ?? 'GET',
      headers,
      body,
    }),
    signal: init.signal ?? undefined,
  })
}

let installed = false
export function installRelayProxy() {
  if (installed) return
  installed = true
  setRelayFetch(proxyFetch)
  setCloudRouterFetch(proxyFetch)
}
