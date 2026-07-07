import { NextRequest } from 'next/server'
import { prisma } from '@/lib/server/db'
import { fail, json, preflight } from '@/lib/server/cors'
import { hashEmailCode, hashPassword, isValidEmail, isValidPassword } from '@/lib/server/crypto'
import { createSession, extractClient, publicUser } from '@/lib/server/session'

const MAX_CODE_ATTEMPTS = 5

export const runtime = 'nodejs'

export async function OPTIONS(req: NextRequest) {
  return preflight(req)
}

export async function POST(req: NextRequest) {
  let body: { email?: string; code?: string; password?: string; nickname?: string }
  try { body = await req.json() } catch { return fail(req, '请求体不是合法 JSON') }

  const email = (body.email ?? '').trim().toLowerCase()
  const code = (body.code ?? '').trim()
  const password = body.password ?? ''
  const nickname = (body.nickname ?? '').trim().slice(0, 64) || null

  if (!isValidEmail(email)) return fail(req, '邮箱格式不合法')
  if (!/^\d{6}$/.test(code)) return fail(req, '验证码格式不合法')
  if (!isValidPassword(password)) return fail(req, '密码需 8-64 位并同时包含字母和数字')

  const exists = await prisma.user.findUnique({ where: { email } })
  if (exists) return fail(req, '该邮箱已注册，请直接登录', 409)

  const codeHash = hashEmailCode(code)
  const now = new Date()

  // 查最近一条未消费的 register 验证码
  const rec = await prisma.emailCode.findFirst({
    where: { email, purpose: 'register', consumedAt: null },
    orderBy: { createdAt: 'desc' },
  })
  if (!rec) return fail(req, '请先发送验证码', 400)
  if (rec.expiresAt < now) return fail(req, '验证码已过期，请重新发送', 400)
  if (rec.attemptCount >= MAX_CODE_ATTEMPTS) return fail(req, '尝试次数过多，请重新发送验证码', 429)

  if (rec.codeHash !== codeHash) {
    await prisma.emailCode.update({ where: { id: rec.id }, data: { attemptCount: { increment: 1 } } })
    return fail(req, '验证码不正确', 400)
  }

  // 通过：标记 consumed + 创建 user
  const passwordHash = await hashPassword(password)
  const user = await prisma.$transaction(async (tx) => {
    await tx.emailCode.update({
      where: { id: rec.id },
      data: { consumedAt: now },
    })
    return tx.user.create({
      data: {
        email,
        passwordHash,
        nickname,
        emailVerifiedAt: now,
      },
    })
  })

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
