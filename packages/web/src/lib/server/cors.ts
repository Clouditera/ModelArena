import { NextRequest, NextResponse } from 'next/server'

const RAW_ALLOWED = process.env.AUTH_ALLOWED_ORIGINS ?? 'http://localhost:3000,http://localhost:3100,chrome-extension://*'
const ALLOWED = RAW_ALLOWED.split(',').map(s => s.trim()).filter(Boolean)

function matchOrigin(origin: string): string | null {
  for (const rule of ALLOWED) {
    if (rule === origin) return origin
    if (rule.endsWith('/*')) {
      const prefix = rule.slice(0, -2)
      if (origin.startsWith(prefix)) return origin
    }
    if (rule === '*') return origin
  }
  return null
}

export function corsHeaders(req: NextRequest): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  const allowed = matchOrigin(origin)
  if (!allowed) return {}
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  }
}

export function preflight(req: NextRequest): NextResponse {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) })
}

/**
 * 快速包装 JSON 响应 + CORS header + 保持 status code。
 */
export function json(req: NextRequest, data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: corsHeaders(req) })
}

export function fail(req: NextRequest, message: string, status = 400): NextResponse {
  return json(req, { ok: false, error: message }, status)
}
