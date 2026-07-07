/**
 * 与后端 /api/auth/* 交互的小工具。UI 组件通过 runtime.authApiBaseUrl 传入 URL 前缀
 * （web = ''，extension = 完整域名）。
 *
 * 所有请求都用 fetch，不需要额外的 http 库。返回类型和后端 route 保持一致。
 */
import type { AuthState, AuthUser } from '@model-arena/core'

export interface AuthApiConfig {
  /** 认证 API 前缀（web = ''；extension = 'https://arena.example.com'） */
  baseUrl: string
  /** 标记请求来源，写入 x-client-platform header */
  platform: 'web' | 'extension'
}

export interface ApiResult<T> {
  ok: boolean
  data?: T
  error?: string
  status: number
}

async function request<T>(cfg: AuthApiConfig, path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const url = (cfg.baseUrl || '') + path
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-client-platform': cfg.platform,
  }
  const providedHeaders = init?.headers as Record<string, string> | undefined
  if (providedHeaders) Object.assign(headers, providedHeaders)

  let res: Response
  try {
    res = await fetch(url, { ...init, headers })
  } catch (e) {
    return { ok: false, error: `网络请求失败：${(e as Error).message}`, status: 0 }
  }
  let json: any
  try { json = await res.json() } catch { json = null }
  if (!res.ok || !json?.ok) {
    return { ok: false, error: json?.error ?? `HTTP ${res.status}`, status: res.status }
  }
  return { ok: true, data: json as T, status: res.status }
}

export function sendCode(cfg: AuthApiConfig, params: { email: string; purpose?: 'register' | 'reset' }) {
  return request<{ ok: true; cooldownSec: number; expiresInSec: number }>(cfg, '/api/auth/send-code', {
    method: 'POST',
    body: JSON.stringify({ email: params.email, purpose: params.purpose ?? 'register' }),
  })
}

export function register(cfg: AuthApiConfig, params: { email: string; code: string; password: string; nickname?: string }) {
  return request<{ ok: true; user: AuthUser } & AuthTokens>(cfg, '/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

export function login(cfg: AuthApiConfig, params: { email: string; password: string }) {
  return request<{ ok: true; user: AuthUser } & AuthTokens>(cfg, '/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  })
}

export function refresh(cfg: AuthApiConfig, refreshToken: string) {
  return request<{ ok: true } & AuthTokens>(cfg, '/api/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  })
}

export function logout(cfg: AuthApiConfig, refreshToken: string) {
  return request<{ ok: true }>(cfg, '/api/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  })
}

export function fetchMe(cfg: AuthApiConfig, accessToken: string) {
  return request<{ ok: true; user: AuthUser }>(cfg, '/api/auth/me', {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  })
}

export interface AuthTokens {
  accessToken: string
  refreshToken: string
  refreshExpiresAt: string
}

/** 组装 AuthState（存进 store 用） */
export function toAuthState(payload: { user: AuthUser } & AuthTokens): AuthState {
  return {
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
    refreshExpiresAt: payload.refreshExpiresAt,
    user: payload.user,
  }
}
