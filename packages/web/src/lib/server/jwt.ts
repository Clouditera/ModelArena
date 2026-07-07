import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-only-please-replace-with-strong-random-string'
const ACCESS_TTL = Number(process.env.JWT_ACCESS_TTL_SEC ?? 900)
const REFRESH_TTL = Number(process.env.JWT_REFRESH_TTL_SEC ?? 30 * 24 * 3600)

export interface AccessTokenPayload {
  sub: string  // user id (stringified)
  email: string
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TTL })
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as AccessTokenPayload
  } catch {
    return null
  }
}

/** 生成 refresh token（随机 32 字节 base64url） + 计算 SHA-256 存储 hash */
export function newRefreshToken(): { token: string; hash: string; expiresAt: Date } {
  const token = crypto.randomBytes(32).toString('base64url')
  const hash = crypto.createHash('sha256').update(token).digest('hex')
  const expiresAt = new Date(Date.now() + REFRESH_TTL * 1000)
  return { token, hash, expiresAt }
}

export function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export const REFRESH_TTL_SEC = REFRESH_TTL
