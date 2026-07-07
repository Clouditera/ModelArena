import { NextRequest } from 'next/server'
import { prisma } from '@/lib/server/db'
import { fail, json, preflight } from '@/lib/server/cors'
import { hashRefreshToken } from '@/lib/server/jwt'

export const runtime = 'nodejs'

export async function OPTIONS(req: NextRequest) {
  return preflight(req)
}

export async function POST(req: NextRequest) {
  let body: { refreshToken?: string }
  try { body = await req.json() } catch { return fail(req, '请求体不是合法 JSON') }
  const rt = (body.refreshToken ?? '').trim()
  if (!rt) return json(req, { ok: true })

  const hash = hashRefreshToken(rt)
  await prisma.authSession.updateMany({
    where: { refreshHash: hash, revokedAt: null },
    data: { revokedAt: new Date() },
  })
  return json(req, { ok: true })
}
