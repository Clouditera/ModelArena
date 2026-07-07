import { prisma } from './db'
import { newRefreshToken, signAccessToken } from './jwt'

/**
 * 为已认证用户创建一次登录会话：
 * - 生成 refresh token 并写 auth_sessions（存 hash）
 * - 生成 access token（不入库）
 * - 返回给前端的 tokens + 用户资料
 */
export async function createSession(params: {
  userId: bigint
  email: string
  platform: 'web' | 'extension'
  userAgent?: string
  ip?: string
}) {
  const { userId, email, platform, userAgent, ip } = params

  const refresh = newRefreshToken()
  await prisma.authSession.create({
    data: {
      userId,
      refreshHash: refresh.hash,
      platform,
      userAgent: userAgent?.slice(0, 255),
      ip: ip?.slice(0, 45),
      expiresAt: refresh.expiresAt,
    },
  })

  const accessToken = signAccessToken({ sub: String(userId), email })

  return {
    accessToken,
    refreshToken: refresh.token,
    refreshExpiresAt: refresh.expiresAt.toISOString(),
  }
}

/** 从请求 header 里读取平台标记与来源信息 */
export function extractClient(req: Request): { platform: 'web' | 'extension'; userAgent?: string; ip?: string } {
  const platform = req.headers.get('x-client-platform') === 'extension' ? 'extension' : 'web'
  const userAgent = req.headers.get('user-agent') ?? undefined
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? req.headers.get('x-real-ip')
    ?? undefined
  return { platform, userAgent, ip }
}

/** 把 User 对象裁剪成对外可见的字段 */
export function publicUser(u: {
  id: bigint; email: string; nickname: string | null; avatarUrl: string | null; createdAt: Date; emailVerifiedAt: Date | null
}) {
  return {
    id: String(u.id),
    email: u.email,
    nickname: u.nickname,
    avatarUrl: u.avatarUrl,
    createdAt: u.createdAt.toISOString(),
    emailVerifiedAt: u.emailVerifiedAt?.toISOString() ?? null,
  }
}
