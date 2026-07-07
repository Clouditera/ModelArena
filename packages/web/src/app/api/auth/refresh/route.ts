import { NextRequest } from 'next/server'
import { prisma } from '@/lib/server/db'
import { fail, json, preflight } from '@/lib/server/cors'
import { hashRefreshToken, newRefreshToken, signAccessToken } from '@/lib/server/jwt'

export const runtime = 'nodejs'

export async function OPTIONS(req: NextRequest) {
  return preflight(req)
}

/**
 * 用旧 refresh token 换新 access token（可选：轮换 refresh token）
 * 这里选择「轮换」：旧的立即作废，新的写入。这样 refresh token 一旦被截获
 * 也无法长期使用（下次真实用户用旧 token 会失败，可触发全量下线告警）。
 */
export async function POST(req: NextRequest) {
  let body: { refreshToken?: string }
  try { body = await req.json() } catch { return fail(req, '请求体不是合法 JSON') }
  const rt = (body.refreshToken ?? '').trim()
  if (!rt) return fail(req, '缺少 refreshToken', 400)

  const hash = hashRefreshToken(rt)
  const session = await prisma.authSession.findUnique({
    where: { refreshHash: hash },
    include: { user: true },
  })
  if (!session || session.revokedAt || session.expiresAt < new Date()) {
    return fail(req, '登录状态已失效，请重新登录', 401)
  }
  if (session.user.status !== 'active') {
    return fail(req, '账号已被禁用', 403)
  }

  const next = newRefreshToken()
  await prisma.$transaction([
    prisma.authSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    }),
    prisma.authSession.create({
      data: {
        userId: session.userId,
        refreshHash: next.hash,
        platform: session.platform,
        userAgent: session.userAgent,
        ip: session.ip,
        expiresAt: next.expiresAt,
      },
    }),
  ])

  const accessToken = signAccessToken({ sub: String(session.userId), email: session.user.email })

  return json(req, {
    ok: true,
    accessToken,
    refreshToken: next.token,
    refreshExpiresAt: next.expiresAt.toISOString(),
  })
}
