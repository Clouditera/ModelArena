import { NextRequest } from 'next/server'
import { prisma } from '@/lib/server/db'
import { fail, json, preflight } from '@/lib/server/cors'
import { isValidEmail, verifyPassword } from '@/lib/server/crypto'
import { createSession, extractClient, publicUser } from '@/lib/server/session'

export const runtime = 'nodejs'

export async function OPTIONS(req: NextRequest) {
  return preflight(req)
}

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string }
  try { body = await req.json() } catch { return fail(req, '请求体不是合法 JSON') }

  const email = (body.email ?? '').trim().toLowerCase()
  const password = body.password ?? ''
  if (!isValidEmail(email)) return fail(req, '邮箱格式不合法')
  if (!password) return fail(req, '密码不能为空')

  // 不区分「用户不存在」与「密码错误」，避免暴露账号存在性
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || user.status !== 'active') return fail(req, '邮箱或密码不正确', 401)

  const ok = await verifyPassword(password, user.passwordHash)
  if (!ok) return fail(req, '邮箱或密码不正确', 401)

  const client = extractClient(req)
  const tokens = await createSession({
    userId: user.id,
    email: user.email,
    platform: client.platform,
    userAgent: client.userAgent,
    ip: client.ip,
  })

  return json(req, {
    ok: true,
    user: publicUser(user),
    ...tokens,
  })
}
