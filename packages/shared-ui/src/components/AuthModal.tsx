import React, { useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom'
import { useArenaStore } from '@model-arena/core'
import Tooltip from './Tooltip'
import type { UiRuntime } from '../runtime'
import * as authApi from '../auth/api'
import { toAuthState } from '../auth/api'

interface Props {
  open: boolean
  onClose: () => void
  runtime: UiRuntime
  /** 初始 tab；默认 login */
  initialTab?: 'login' | 'register'
}

type Tab = 'login' | 'register'

export default function AuthModal({ open, onClose, runtime, initialTab = 'login' }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const setAuth = useArenaStore(s => s.setAuth)

  const cfg: authApi.AuthApiConfig = {
    baseUrl: runtime.authApiBaseUrl ?? '',
    platform: runtime.isExtension ? 'extension' : 'web',
  }

  useEffect(() => {
    if (open) setTab(initialTab)
  }, [open, initialTab])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return ReactDOM.createPortal(
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(15,22,38,.36)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        animation: 'mar-fade-in .12s ease-out',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: 420, maxHeight: '85vh',
          background: '#fff', borderRadius: 14,
          display: 'flex', flexDirection: 'column',
          boxShadow: '0 24px 60px -16px rgba(15,22,38,.28), 0 8px 18px -6px rgba(15,22,38,.16)',
          overflow: 'hidden',
        }}
      >
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 14px 12px 16px',
          borderBottom: '1px solid var(--hairline)',
          background: 'linear-gradient(180deg, #f7f8fc, #fff)',
        }}>
          <div style={{ display: 'flex', gap: 4 }}>
            <TabButton active={tab === 'login'} onClick={() => setTab('login')}>登录</TabButton>
            <TabButton active={tab === 'register'} onClick={() => setTab('register')}>注册</TabButton>
          </div>
          <Tooltip label="关闭" placement="bottom">
            <button
              onClick={onClose}
              aria-label="关闭"
              style={{
                width: 28, height: 28, borderRadius: 8,
                border: 'none', background: 'transparent', color: 'var(--muted)',
                cursor: 'pointer', fontSize: 18, lineHeight: 1,
              }}
            >×</button>
          </Tooltip>
        </div>

        <div style={{ padding: '18px 22px 22px' }}>
          {tab === 'login' ? (
            <LoginPanel
              cfg={cfg}
              onSuccess={(data) => { setAuth(toAuthState(data)); onClose() }}
              onSwitchToRegister={() => setTab('register')}
            />
          ) : (
            <RegisterPanel
              cfg={cfg}
              onSuccess={(data) => { setAuth(toAuthState(data)); onClose() }}
              onSwitchToLogin={() => setTab('login')}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

function TabButton({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '6px 14px', border: 'none', background: 'transparent',
        color: active ? 'var(--accent)' : 'var(--muted)',
        fontSize: 14, fontWeight: 700, cursor: 'pointer',
        borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent',
        marginBottom: -12, paddingBottom: 12,
        transition: 'color .15s, border-color .15s',
      }}
    >
      {children}
    </button>
  )
}

/* ── 登录面板 ────────────────────────────────────────────── */

function LoginPanel({
  cfg,
  onSuccess,
  onSwitchToRegister,
}: {
  cfg: authApi.AuthApiConfig
  onSuccess: (data: Parameters<typeof toAuthState>[0]) => void
  onSwitchToRegister: () => void
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    setError('')
    setBusy(true)
    const res = await authApi.login(cfg, { email: email.trim(), password })
    setBusy(false)
    if (!res.ok || !res.data) return setError(res.error ?? '登录失败')
    onSuccess(res.data)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Field label="邮箱">
        <TextInput
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          onEnter={submit}
        />
      </Field>
      <Field label="密码">
        <TextInput
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          placeholder="请输入密码"
          onEnter={submit}
        />
      </Field>

      {error && <ErrorBox>{error}</ErrorBox>}

      <PrimaryButton disabled={busy || !email || !password} onClick={submit}>
        {busy ? '登录中…' : '登录'}
      </PrimaryButton>

      <div style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
        还没有账号？
        <a onClick={onSwitchToRegister} style={{ marginLeft: 4, color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}>
          去注册
        </a>
      </div>
    </div>
  )
}

/* ── 注册面板 ────────────────────────────────────────────── */

function RegisterPanel({
  cfg,
  onSuccess,
  onSwitchToLogin,
}: {
  cfg: authApi.AuthApiConfig
  onSuccess: (data: Parameters<typeof toAuthState>[0]) => void
  onSwitchToLogin: () => void
}) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [nickname, setNickname] = useState('')
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current) }, [])

  const startCooldown = (sec: number) => {
    setCooldown(sec)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setCooldown(c => {
        if (c <= 1) { if (timerRef.current) clearInterval(timerRef.current); return 0 }
        return c - 1
      })
    }, 1000)
  }

  const sendCode = async () => {
    setError(''); setOk('')
    if (!email.trim()) return setError('请先填写邮箱')
    setSending(true)
    const res = await authApi.sendCode(cfg, { email: email.trim(), purpose: 'register' })
    setSending(false)
    if (!res.ok) return setError(res.error ?? '发送失败')
    startCooldown(res.data?.cooldownSec ?? 60)
    setOk('验证码已发送，请查收邮箱')
  }

  const submit = async () => {
    setError(''); setOk('')
    if (password !== confirmPassword) return setError('两次输入的密码不一致')
    setBusy(true)
    const res = await authApi.register(cfg, {
      email: email.trim(),
      code: code.trim(),
      password,
      nickname: nickname.trim() || undefined,
    })
    setBusy(false)
    if (!res.ok || !res.data) return setError(res.error ?? '注册失败')
    onSuccess(res.data)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Field label="邮箱">
        <TextInput type="email" autoComplete="email" value={email} onChange={setEmail} placeholder="you@example.com" />
      </Field>

      <Field label="验证码">
        <div style={{ display: 'flex', gap: 8 }}>
          <TextInput
            type="text"
            value={code}
            onChange={v => setCode(v.replace(/\D/g, '').slice(0, 6))}
            placeholder="6 位数字"
            style={{ flex: 1 }}
          />
          <button
            onClick={sendCode}
            disabled={sending || cooldown > 0 || !email.trim()}
            style={{
              minWidth: 108, padding: '0 12px', borderRadius: 8,
              border: '1px solid var(--line-2)',
              background: sending || cooldown > 0 || !email.trim() ? '#f3f4f9' : '#fff',
              color: sending || cooldown > 0 || !email.trim() ? 'var(--muted-2)' : 'var(--ink-2)',
              fontSize: 12.5, fontWeight: 600,
              cursor: sending || cooldown > 0 || !email.trim() ? 'not-allowed' : 'pointer',
            }}
          >
            {sending ? '发送中…' : cooldown > 0 ? `${cooldown}s 后重发` : '发送验证码'}
          </button>
        </div>
      </Field>

      <Field label="密码" hint="8-64 位，含字母和数字">
        <TextInput type="password" autoComplete="new-password" value={password} onChange={setPassword} placeholder="设置登录密码" />
      </Field>

      <Field label="确认密码">
        <TextInput type="password" autoComplete="new-password" value={confirmPassword} onChange={setConfirmPassword} placeholder="再次输入密码" onEnter={submit} />
      </Field>

      <Field label="昵称（可选）">
        <TextInput type="text" value={nickname} onChange={v => setNickname(v.slice(0, 32))} placeholder="展示名，可留空" />
      </Field>

      {ok && (
        <div style={{ padding: '8px 10px', borderRadius: 7, background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: 12 }}>
          {ok}
        </div>
      )}
      {error && <ErrorBox>{error}</ErrorBox>}

      <PrimaryButton disabled={busy || !email || !code || !password || !confirmPassword} onClick={submit}>
        {busy ? '注册中…' : '注册并登录'}
      </PrimaryButton>

      <div style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
        已有账号？
        <a onClick={onSwitchToLogin} style={{ marginLeft: 4, color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}>
          去登录
        </a>
      </div>
    </div>
  )
}

/* ── 通用小组件 ──────────────────────────────────────────── */

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <span style={{ fontSize: 12, color: 'var(--muted)' }}>
        {label}{hint && <span style={{ marginLeft: 6, color: 'var(--muted-2)' }}>· {hint}</span>}
      </span>
      {children}
    </label>
  )
}

function TextInput({ type = 'text', value, onChange, placeholder, autoComplete, style, onEnter }: {
  type?: string; value: string; onChange: (v: string) => void; placeholder?: string;
  autoComplete?: string; style?: React.CSSProperties; onEnter?: () => void
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      autoComplete={autoComplete}
      onKeyDown={e => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter() } }}
      style={{
        width: '100%', boxSizing: 'border-box',
        padding: '9px 11px', borderRadius: 8,
        border: '1px solid var(--line-2)', outline: 'none',
        fontSize: 13, color: 'var(--ink)', background: '#fff',
        fontFamily: 'inherit',
        ...style,
      }}
    />
  )
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ padding: '8px 10px', borderRadius: 7, background: '#fff5f5', border: '1px solid #fecdd3', color: '#be123c', fontSize: 12 }}>
      {children}
    </div>
  )
}

function PrimaryButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '10px 14px', borderRadius: 9, border: 'none',
        background: disabled ? '#aab2c2' : 'var(--accent)',
        color: '#fff', fontSize: 13, fontWeight: 700,
        cursor: disabled ? 'not-allowed' : 'pointer',
        marginTop: 2,
        transition: 'background .15s',
      }}
    >
      {children}
    </button>
  )
}
