import { PrismaClient } from '@prisma/client'

/**
 * Next.js dev 模式下模块热重载会重复实例化 PrismaClient，
 * 用 globalThis 单例避免大量连接堆积。
 */
declare global {
  // eslint-disable-next-line no-var
  var __marPrisma: PrismaClient | undefined
}

export const prisma =
  global.__marPrisma
  ?? new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  })

if (process.env.NODE_ENV !== 'production') {
  global.__marPrisma = prisma
}
