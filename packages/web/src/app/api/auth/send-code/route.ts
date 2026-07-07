import { NextRequest } from 'next/server'
import { prisma } from '@/lib/server/db'
import { fail, json, preflight } from '@/lib/server/cors'
import { generateEmailCode, hashEmailCode, isValidEmail } from '@/lib/server/crypto'
import { sendVerificationCode } from '@/lib/server/mail'

const COOLDOWN_SEC = 60
const CODE_TTL_SEC = 10 * 60

export const runtime = 'nodejs'

export async function OPTIONS(req: NextRequest) {
  return preflight(req)
}

export async function POST(req: NextRequest) {
  let body: { email?: string; purpose?: string }
  try { body = await req.json() } catch { return fail(req, '请求体不是合法 JSON') }

  const email = (body.email ?? '').trim().toLowerCase()
  const purpose = body.purpose === 'reset' ? 'reset' : 'register'
  if (!isValidEmail(email)) return fail(req, '邮箱格式不合法')

  if (purpose === 'register') {
    const exists = await prisma.user.findUnique({ where: { email } })
    if (exists) return fail(req, '该邮箱已注册，请直接登录', 409)
  } else {
    const exists = await prisma.user.findUnique({ where: { email } })
    if (!exists) return fail(req, '该邮箱未注册', 404)
  }

  // 60s 冷却：如果最近有一条 code 未过期且发送时间 < 60s 前，拒绝
  const now = new Date()
  const cooldownAt = new Date(now.getTime() - COOLDOWN_SEC * 1000)
  const recent = await prisma.emailCode.findFirst({
    where: { email, purpose, createdAt: { gt: cooldownAt } },
    orderBy: { createdAt: 'desc' },
  })
  if (recent) {
    const wait = Math.max(1, COOLDOWN_SEC - Math.floor((now.getTime() - recent.createdAt.getTime()) / 1000))
    return fail(req, `请求过于频繁，请 ${wait} 秒后再试`, 429)
  }

  const code = generateEmailCode()
  const codeHash = hashEmailCode(code)
  const expiresAt = new Date(now.getTime() + CODE_TTL_SEC * 1000)

  await prisma.emailCode.create({
    data: { email, codeHash, purpose, expiresAt },
  })

  const mailRes = await sendVerificationCode(email, code, purpose)
  if (!mailRes.ok) {
    return fail(req, `发送验证码失败：${mailRes.error ?? 'unknown'}`, 502)
  }

  return json(req, { ok: true, cooldownSec: COOLDOWN_SEC, expiresInSec: CODE_TTL_SEC })
}
