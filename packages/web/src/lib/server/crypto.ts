import bcrypt from 'bcryptjs'
import crypto from 'node:crypto'

const BCRYPT_ROUNDS = 10

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, BCRYPT_ROUNDS)
}

export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash)
}

/** 生成 6 位数字验证码 */
export function generateEmailCode(): string {
  const n = crypto.randomInt(0, 1_000_000)
  return String(n).padStart(6, '0')
}

export function hashEmailCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex')
}

/** 密码强度：8-64 字符，至少含字母与数字 */
export function isValidPassword(pw: string): boolean {
  if (typeof pw !== 'string') return false
  if (pw.length < 8 || pw.length > 64) return false
  return /[a-zA-Z]/.test(pw) && /\d/.test(pw)
}

/** 邮箱格式简单校验 */
export function isValidEmail(email: string): boolean {
  if (typeof email !== 'string' || email.length > 254) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
