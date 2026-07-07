import React, { useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom'
import { useArenaStore } from '@model-arena/core'
import Tooltip from './Tooltip'
import type { UiRuntime } from '../runtime'
import * as authApi from '../auth/api'

interface Props {
  runtime: UiRuntime
  /** 点击「登录」按钮时打开 AuthModal */
  onOpenAuth: () => void
  style?: React.CSSProperties
}

/**
 * 侧栏底部：未登录时显示「登录」按钮，已登录时显示头像 + 昵称，点击展开菜单。
 * 与「反馈 / 配置」并排放置时可传 style 控制 flex 布局。
 */
export default function UserMenu({ runtime, onOpenAuth, style }: Props) {
  const auth = useArenaStore(s => s.settings.auth)
  const clearAuth = useArenaStore(s => s.clearAuth)
  const [menuOpen, setMenuOpen] = useState(false)
  const [pos, setPos] = useState({ left: 0, top: 0 })
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest('[data-user-menu]')) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const openMenu = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      setPos({ left: rect.left, top: rect.top - 8 })
    }
    setMenuOpen(o => !o)
  }

  const handleLogout = async () => {
    if (auth?.refreshToken) {
      const cfg: authApi.AuthApiConfig = {
        baseUrl: runtime.authApiBaseUrl ?? '',
        platform: runtime.isExtension ? 'extension' : 'web',
      }
      try { await authApi.logout(cfg, auth.refreshToken) } catch { /* ignore */ }
    }
    clearAuth()
    setMenuOpen(false)
  }

  if (!auth) {
    return (
      <Tooltip label="登录 / 注册" placement="top" style={style}>
        <button
          onClick={onOpenAuth}
          aria-label="登录 / 注册"
          className="sidebar-btn"
          style={{
            width: 36, height: 36, borderRadius: 9,
            border: '1px solid var(--line-2)', background: '#fff',
            color: 'var(--muted)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', transition: 'all .15s',
            flexShrink: 0,
          }}
        >
          <UserIcon size={16} />
        </button>
      </Tooltip>
    )
  }

  const label = auth.user.nickname || auth.user.email.split('@')[0]
  const initial = (auth.user.nickname?.trim()[0] || auth.user.email[0] || '?').toUpperCase()

  return (
    <>
      <Tooltip label={label} placement="top" style={style}>
        <button
          ref={triggerRef}
          onClick={openMenu}
          data-user-menu
          aria-label={label}
          className="sidebar-btn"
          style={{
            width: 36, height: 36, borderRadius: 9,
            border: '1px solid var(--line-2)', background: '#fff',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', transition: 'all .15s',
            flexShrink: 0, padding: 0,
          }}
        >
          <Avatar initial={initial} size={26} fontSize={12} />
        </button>
      </Tooltip>

      {menuOpen && ReactDOM.createPortal(
        <div
          data-user-menu
          style={{
            position: 'fixed', left: pos.left, top: pos.top, transform: 'translateY(-100%)',
            width: 240, background: '#fff', border: '1px solid var(--line-2)',
            borderRadius: 12, padding: 6, zIndex: 9999,
            boxShadow: '0 20px 40px -16px rgba(15,22,38,.22), 0 4px 12px -4px rgba(15,22,38,.1)',
          }}
        >
          <div style={{ padding: '10px 10px 8px', borderBottom: '1px solid var(--hairline)', marginBottom: 4 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {label}
            </div>
            <div style={{ marginTop: 3, fontSize: 11.5, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {auth.user.email}
            </div>
          </div>
          <MenuItem onClick={handleLogout} danger>退出登录</MenuItem>
        </div>,
        document.body,
      )}
    </>
  )
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: '100%', textAlign: 'left',
        padding: '8px 10px', borderRadius: 8,
        border: 'none', background: 'transparent',
        color: danger ? '#dc2626' : 'var(--ink-2)',
        fontSize: 12.5, fontWeight: 500, cursor: 'pointer',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = danger ? '#fef2f2' : '#f5f6fa' }}
      onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
    >
      {children}
    </button>
  )
}

function Avatar({ initial, size = 26, fontSize = 12 }: { initial: string; size?: number; fontSize?: number }) {
  return (
    <span style={{
      width: size, height: size, borderRadius: '50%',
      background: 'var(--accent)', color: '#fff',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize, flexShrink: 0,
    }}>
      {initial}
    </span>
  )
}

function UserIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}
