import { NextRequest } from 'next/server'
import { prisma } from '@/lib/server/db'
import { fail, json, preflight } from '@/lib/server/cors'
import { verifyAccessToken } from '@/lib/server/jwt'
import { publicUser } from '@/lib/server/session'

export const runtime = 'nodejs'

export async function OPTIONS(req: NextRequest) {
  return preflight(req)
}

export async function GET(req: NextRequest) {
  const auth = req.headers.get('authorization') ?? ''
  const m = /^Bearer\s+(.+)$/i.exec(auth)
  if (!m) return fail(req, '未认证', 401)
  const payload = verifyAccessToken(m[1])
  if (!payload) return fail(req, 'accessToken 无效或已过期', 401)

  const user = await prisma.user.findUnique({ where: { id: BigInt(payload.sub) } })
  if (!user || user.status !== 'active') return fail(req, '账号不存在或已禁用', 403)

  return json(req, { ok: true, user: publicUser(user) })
}
