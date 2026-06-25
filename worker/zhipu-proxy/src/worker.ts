const ZHIPU_API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
const DEEPSEEK_API_BASE = 'https://api.deepseek.com'
const QWEN_API_BASE = 'https://dashscope.aliyuncs.com/compatible-mode'

const FEISHU_WEBHOOK_URL = 'https://open.feishu.cn/open-apis/bot/v2/hook/82a36f5e-ae03-4224-9a26-eade923dda9b'
const FEISHU_SECRET = '3coMuAWDrilFOAblXLB0Ag'
const LINEAR_API_URL = 'https://api.linear.app/graphql'
const LINEAR_TEAM_KEY = 'MOD'   // ModelArena: https://linear.app/clouditera2026/team/MOD/active

export interface Env {
  ZHIPU_API_KEY: string
  DEEPSEEK_API_KEY: string
  QWEN_API_KEY: string
  LINEAR_API_TOKEN: string
}

type Route =
  | { kind: 'zhipu' }
  | { kind: 'deepseek'; path: string }
  | { kind: 'qwen'; path: string }
  | { kind: 'feedback' }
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
  if (p === '/feedback') {
    return { kind: 'feedback' }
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
    if (route.kind === 'qwen') {
      const upstreamUrl = QWEN_API_BASE + route.path + url.search
      return proxy(req, upstreamUrl, env.QWEN_API_KEY, 'QWEN_API_KEY', cors)
    }
    // feedback
    return handleFeedback(req, env, cors)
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

interface FeedbackImage {
  name: string
  dataUrl: string   // data:image/png;base64,...
}

interface FeedbackPayload {
  text: string
  images?: FeedbackImage[]
  extensionVersion?: string
  userAgent?: string
}

async function handleFeedback(req: Request, env: Env, cors: Record<string, string>): Promise<Response> {
  let payload: FeedbackPayload
  try {
    payload = await req.json() as FeedbackPayload
  } catch {
    return jsonResp({ ok: false, error: 'Bad JSON' }, 400, cors)
  }

  const text = (payload.text ?? '').trim()
  if (!text) {
    return jsonResp({ ok: false, error: '反馈内容不能为空' }, 400, cors)
  }
  const images = payload.images ?? []

  // 先把图片上传到 Linear，拿到公网 assetUrl
  const imageUploads: Array<{ name: string; url?: string; error?: string }> = []
  if (env.LINEAR_API_TOKEN && images.length > 0) {
    for (const img of images) {
      try {
        const url = await uploadImageToLinear(env.LINEAR_API_TOKEN, img)
        imageUploads.push({ name: img.name, url })
      } catch (e) {
        imageUploads.push({ name: img.name, error: String((e as Error).message ?? e) })
      }
    }
  }

  const okUrls = imageUploads.map(u => u.url).filter((u): u is string => !!u)
  const meta = [
    `版本：${payload.extensionVersion ?? '未知'}`,
    images.length ? `附件：${okUrls.length}/${images.length} 张图片` : '',
    payload.userAgent ? `UA：${payload.userAgent.slice(0, 200)}` : '',
  ].filter(Boolean).join('\n')

  // 1) 飞书消息：文本 + 图片链接
  let feishuText = `[ModelArena 反馈]\n\n${text}\n\n---\n${meta}`
  if (okUrls.length) {
    feishuText += '\n\n📎 附件：\n' + okUrls.map((u, i) => `[${i + 1}] ${u}`).join('\n')
  }
  const feishuResult = await sendFeishu(feishuText).catch(e => ({ ok: false, error: String(e) }))

  // 2) Linear issue：描述中 markdown 引用图片
  let linearResult: { ok: boolean; error?: string; url?: string }
  if (!env.LINEAR_API_TOKEN) {
    linearResult = { ok: false, error: 'missing LINEAR_API_TOKEN secret' }
  } else {
    linearResult = await createLinearIssue(env.LINEAR_API_TOKEN, text, meta, okUrls).catch(e => ({ ok: false, error: String(e) }))
  }

  const ok = feishuResult.ok || linearResult.ok
  return jsonResp({
    ok,
    feishu: feishuResult,
    linear: linearResult,
    imageUploads,
  }, ok ? 200 : 500, cors)
}

async function sendFeishu(text: string): Promise<{ ok: boolean; error?: string }> {
  const timestamp = Math.floor(Date.now() / 1000).toString()
  const sign = await feishuSign(FEISHU_SECRET, timestamp)
  const body = {
    timestamp,
    sign,
    msg_type: 'text',
    content: { text },
  }
  const res = await fetch(FEISHU_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({} as Record<string, unknown>))
  if (!res.ok || (json as { code?: number }).code !== 0) {
    return { ok: false, error: `飞书 HTTP ${res.status}: ${JSON.stringify(json).slice(0, 200)}` }
  }
  return { ok: true }
}

// 飞书 v2 自定义机器人签名：HmacSHA256(key=`${ts}\n${secret}`, data=empty) → base64
async function feishuSign(secret: string, timestamp: string): Promise<string> {
  const stringToSign = `${timestamp}\n${secret}`
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(stringToSign),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new ArrayBuffer(0))
  return arrayBufferToBase64(sig)
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let s = ''
  for (let i = 0; i < bytes.byteLength; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}

async function createLinearIssue(
  token: string,
  text: string,
  meta: string,
  imageUrls: string[] = [],
): Promise<{ ok: boolean; error?: string; url?: string }> {
  // 先按 key 查 team id，避免硬编码 ID 不匹配
  const teamId = await getLinearTeamIdByKey(token, LINEAR_TEAM_KEY)
  if (!teamId) {
    const debug = await listAccessibleTeams(token).catch(() => '查询失败')
    return { ok: false, error: `Linear: 未找到 key="${LINEAR_TEAM_KEY}" 的 team。当前 LINEAR_API_TOKEN 可访问：${debug}` }
  }

  const title = text.split('\n')[0].slice(0, 60) || 'ModelArena 用户反馈'
  let description = `${text}\n\n---\n${meta}`
  if (imageUrls.length) {
    description += '\n\n## 附件\n' + imageUrls.map((u, i) => `![image-${i + 1}](${u})`).join('\n\n')
  }
  const mutation = `mutation IssueCreate($input: IssueCreateInput!) {
    issueCreate(input: $input) {
      success
      issue { id identifier url title }
    }
  }`
  const res = await fetch(LINEAR_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token,
    },
    body: JSON.stringify({
      query: mutation,
      variables: {
        input: { teamId, title, description },
      },
    }),
  })
  const json = await res.json().catch(() => ({} as Record<string, unknown>)) as {
    data?: { issueCreate?: { success?: boolean; issue?: { url?: string } } }
    errors?: unknown
  }
  if (json.errors) {
    return { ok: false, error: `Linear: ${JSON.stringify(json.errors).slice(0, 300)}` }
  }
  if (!json.data?.issueCreate?.success) {
    return { ok: false, error: `Linear: 创建失败 ${JSON.stringify(json).slice(0, 200)}` }
  }
  return { ok: true, url: json.data.issueCreate.issue?.url }
}

async function getLinearTeamIdByKey(token: string, key: string): Promise<string | null> {
  const query = `query TeamByKey($key: String!) {
    teams(filter: { key: { eq: $key } }, first: 1) {
      nodes { id key name }
    }
  }`
  const res = await fetch(LINEAR_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token,
    },
    body: JSON.stringify({ query, variables: { key } }),
  })
  const json = await res.json().catch(() => ({})) as {
    data?: { teams?: { nodes?: Array<{ id?: string }> } }
  }
  return json.data?.teams?.nodes?.[0]?.id ?? null
}

// 用 Linear GraphQL fileUpload mutation 上传图片，返回公网 assetUrl
async function uploadImageToLinear(token: string, img: FeedbackImage): Promise<string | undefined> {
  const m = /^data:([^;]+);base64,(.+)$/.exec(img.dataUrl)
  if (!m) throw new Error('dataUrl 格式错误')
  const contentType = m[1]
  const base64 = m[2]
  const binary = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
  const size = binary.byteLength

  const mutation = `mutation FileUpload($contentType: String!, $filename: String!, $size: Int!) {
    fileUpload(contentType: $contentType, filename: $filename, size: $size, makePublic: true) {
      success
      uploadFile {
        uploadUrl
        assetUrl
        headers { key value }
      }
    }
  }`
  const res = await fetch(LINEAR_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': token },
    body: JSON.stringify({
      query: mutation,
      variables: { contentType, filename: img.name, size },
    }),
  })
  const json = await res.json().catch(() => ({})) as {
    data?: { fileUpload?: { success?: boolean; uploadFile?: { uploadUrl?: string; assetUrl?: string; headers?: Array<{ key: string; value: string }> } } }
    errors?: Array<{ message?: string }>
  }
  if (json.errors?.length) {
    throw new Error(json.errors.map(e => e.message).join('; '))
  }
  const uf = json.data?.fileUpload?.uploadFile
  if (!uf?.uploadUrl || !uf?.assetUrl) {
    throw new Error('fileUpload 返回缺少 uploadUrl/assetUrl，可能 token 缺少 Create attachments 权限')
  }

  const headers: Record<string, string> = { 'Content-Type': contentType }
  for (const h of uf.headers ?? []) headers[h.key] = h.value

  const putRes = await fetch(uf.uploadUrl, {
    method: 'PUT',
    headers,
    body: binary,
  })
  if (!putRes.ok) {
    const t = await putRes.text().catch(() => '')
    throw new Error(`S3 上传 HTTP ${putRes.status}: ${t.slice(0, 150)}`)
  }
  return uf.assetUrl
}

async function listAccessibleTeams(token: string): Promise<string> {
  const query = `query { teams(first: 50) { nodes { key name } } viewer { name email } }`
  const res = await fetch(LINEAR_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token,
    },
    body: JSON.stringify({ query }),
  })
  const json = await res.json().catch(() => ({})) as {
    data?: {
      teams?: { nodes?: Array<{ key?: string; name?: string }> }
      viewer?: { name?: string; email?: string }
    }
  }
  const teams = json.data?.teams?.nodes ?? []
  const viewer = json.data?.viewer
  const teamList = teams.map(t => `${t.key}=${t.name}`).join(', ') || '无可访问 team'
  const who = viewer ? `账号 ${viewer.name}<${viewer.email}>` : '账号未知'
  return `${who}, teams=[${teamList}]`
}

function jsonResp(data: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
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
