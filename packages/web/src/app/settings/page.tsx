'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useArenaStore } from '@model-arena/core'
import type { ProviderName, CloudRouterVendor } from '@model-arena/core'

const PROVIDERS: { key: ProviderName; label: string; placeholder: string; docsUrl: string }[] = [
  { key: 'openai',    label: 'OpenAI',           placeholder: 'sk-...',       docsUrl: 'https://platform.openai.com/api-keys' },
  { key: 'anthropic', label: 'Anthropic Claude',  placeholder: 'sk-ant-...',   docsUrl: 'https://console.anthropic.com/settings/keys' },
  { key: 'gemini',    label: 'Google Gemini',     placeholder: 'AIza...',      docsUrl: 'https://aistudio.google.com/app/apikey' },
  { key: 'deepseek',  label: 'DeepSeek',          placeholder: 'sk-...',       docsUrl: 'https://platform.deepseek.com/api_keys' },
  { key: 'moonshot',  label: 'Moonshot (Kimi)',   placeholder: 'sk-...',       docsUrl: 'https://platform.moonshot.cn/console/api-keys' },
  { key: 'qwen',      label: '阿里云千问',         placeholder: 'sk-...',       docsUrl: 'https://bailian.console.aliyun.com/' },
  { key: 'zhipu',     label: '智谱 GLM',           placeholder: '...',          docsUrl: 'https://open.bigmodel.cn/usercenter/apikeys' },
]

const CR_VENDORS: { key: CloudRouterVendor; label: string; placeholder: string; color: string }[] = [
  { key: 'claude',   label: 'Claude (Anthropic)', placeholder: 'cr-...', color: '#c85c1a' },
  { key: 'gpt',      label: 'GPT (OpenAI)',        placeholder: 'cr-...', color: '#0f1626' },
  { key: 'gemini',   label: 'Gemini (Google)',     placeholder: 'cr-...', color: '#1a73e8' },
  { key: 'deepseek', label: 'DeepSeek',            placeholder: 'cr-...', color: '#2b5ce6' },
  { key: 'kimi',     label: 'Kimi (Moonshot)',     placeholder: 'cr-...', color: '#7c3aed' },
  { key: 'glm',      label: 'GLM (智谱)',           placeholder: 'cr-...', color: '#0062cc' },
  { key: 'minimax',  label: 'MiniMax',             placeholder: 'cr-...', color: '#059669' },
]

const WEB_MODELS_META: { key: string; label: string; loginUrl: string }[] = [
  { key: 'chatgpt',  label: 'ChatGPT (Web)',  loginUrl: 'https://chatgpt.com' },
  { key: 'claude',   label: 'Claude (Web)',   loginUrl: 'https://claude.ai' },
  { key: 'deepseek', label: 'DeepSeek (Web)', loginUrl: 'https://chat.deepseek.com' },
  { key: 'kimi',     label: 'Kimi (Web)',     loginUrl: 'https://kimi.moonshot.cn' },
  { key: 'qwen',     label: '通义千问 (Web)', loginUrl: 'https://tongyi.aliyun.com/qianwen' },
]

export default function SettingsPage() {
  const { settings, updateSettings, refreshModels } = useArenaStore()
  const [keys, setKeys] = useState<Partial<Record<ProviderName, string>>>({})
  const [crKeys, setCrKeys] = useState<Partial<Record<CloudRouterVendor, string>>>({})
  const [webCookies, setWebCookies] = useState<Partial<Record<string, string>>>({})
  const [saved, setSaved] = useState(false)
  const initialized = useRef(false)

  useEffect(() => {
    const hasRealSettings = !!(
      Object.keys(settings.apiKeys ?? {}).length ||
      Object.values(settings.cloudRouterKeys ?? {}).some(k => !!k)
    )
    if (initialized.current && !hasRealSettings) return
    initialized.current = true

    const masked: Partial<Record<ProviderName, string>> = {}
    for (const [k, v] of Object.entries(settings.apiKeys ?? {})) {
      masked[k as ProviderName] = v ? '••••••••' + v.slice(-4) : ''
    }
    setKeys(masked)

    const maskedCr: Partial<Record<CloudRouterVendor, string>> = {}
    for (const [k, v] of Object.entries(settings.cloudRouterKeys ?? {})) {
      maskedCr[k as CloudRouterVendor] = v ? '••••••••' + v.slice(-4) : ''
    }
    setCrKeys(maskedCr)
    setWebCookies({ ...settings.webCookies })
  }, [settings])

  const handleSave = () => {
    const currentSettings = useArenaStore.getState().settings

    const newApiKeys: Partial<Record<ProviderName, string>> = { ...currentSettings.apiKeys }
    for (const [k, v] of Object.entries(keys)) {
      if (v && !v.startsWith('••••')) newApiKeys[k as ProviderName] = v.trim()
      else if (!v) delete newApiKeys[k as ProviderName]
    }

    const newCrKeys: Partial<Record<CloudRouterVendor, string>> = { ...currentSettings.cloudRouterKeys }
    for (const [k, v] of Object.entries(crKeys)) {
      const vendor = k as CloudRouterVendor
      if (v && !v.startsWith('••••')) newCrKeys[vendor] = v.trim()
      else if (!v) delete newCrKeys[vendor]
    }

    const newWebCookies: Partial<Record<string, string>> = {}
    for (const [k, v] of Object.entries(webCookies)) {
      if (v?.trim()) newWebCookies[k] = v.trim()
    }

    updateSettings({ apiKeys: newApiKeys, cloudRouterKeys: newCrKeys, webCookies: newWebCookies })
    refreshModels()
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', fontFamily: 'var(--font-sans)' }}>
      <header style={{
        height: 56, padding: '0 32px',
        display: 'flex', alignItems: 'center', gap: 16,
        borderBottom: '1px solid var(--line)',
        background: 'rgba(255,255,255,.8)', backdropFilter: 'blur(8px)',
        position: 'sticky', top: 0, zIndex: 10,
      }}>
        <Link href="/" style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          textDecoration: 'none', color: 'var(--muted)', fontSize: 13, fontWeight: 500,
        }}>
          ← 返回工作台
        </Link>
        <span style={{ color: 'var(--line-2)' }}>|</span>
        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>设置</span>
      </header>

      <div style={{ maxWidth: 720, margin: '0 auto', padding: '40px 24px 80px' }}>

        {/* CloudRouter 分厂商 Key */}
        <Section
          title="CloudRouter Key（按厂商配置）"
          badge="推荐"
          desc={
            <>
              没有各厂商 API Key？在{' '}
              <a href="https://www.cloudrouter.online/" target="_blank" rel="noopener noreferrer"
                style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
                cloudrouter.online
              </a>{' '}
              注册后，每个厂商需要单独申请一个 Key，分别填入下方对应位置。
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {CR_VENDORS.map(v => (
              <KeyInput
                key={v.key}
                label={v.label}
                labelColor={v.color}
                placeholder={v.placeholder}
                value={crKeys[v.key] ?? ''}
                onChange={val => setCrKeys(prev => ({ ...prev, [v.key]: val }))}
                docsUrl="https://www.cloudrouter.online/"
                docsLabel="前往注册"
                accent
              />
            ))}
          </div>
          <div style={{ marginTop: 14, padding: '8px 12px', borderRadius: 8, background: 'var(--accent-soft)', fontSize: 12, color: 'var(--accent-ink)' }}>
            每个 Key 只支持对应厂商的模型。各厂商直连 Key（下方）优先级更高。
          </div>
        </Section>

        {/* Web 直连（免 Key） */}
        <Section
          title="Web 直连（免 API Key）"
          badge="免费"
          desc={
            <>
              无需 API Key，直接使用各大模型的 Web 端。需先在浏览器登录对应网站，然后通过开发者工具获取 Cookie 填入下方。
              Cookie 仅存储在本地浏览器，不会上传到服务器。
            </>
          }
        >
          <div style={{ marginBottom: 16, padding: '10px 14px', borderRadius: 10, background: '#fffbeb', border: '1px solid #fde68a', fontSize: 12, color: '#92400e', lineHeight: 1.6 }}>
            <strong>如何获取 Cookie：</strong>在浏览器中登录目标网站 → 按 F12 打开开发者工具 → 进入「应用程序 / Application」→「Cookie」→ 选择对应域名 → 复制所有 Cookie（可用 EditThisCookie 等扩展一键复制）。
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {WEB_MODELS_META.map(m => (
              <KeyInput
                key={m.key}
                label={m.label}
                placeholder={`在 ${m.loginUrl} 登录后粘贴 Cookie...`}
                value={webCookies[m.key] ?? ''}
                onChange={v => setWebCookies(prev => ({ ...prev, [m.key]: v }))}
                docsUrl={m.loginUrl}
                docsLabel="前往登录"
                isTextarea
              />
            ))}
          </div>
        </Section>

        {/* 各厂商直连 Key */}
        <Section
          title="各厂商直连 API Key"
          desc="已配置的 Key 将覆盖 CloudRouter 同名厂商的模型，直连对应厂商 API，延迟更低。"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {PROVIDERS.map(p => (
              <KeyInput
                key={p.key}
                label={p.label}
                placeholder={p.placeholder}
                value={keys[p.key] ?? ''}
                onChange={v => setKeys(prev => ({ ...prev, [p.key]: v }))}
                docsUrl={p.docsUrl}
                docsLabel="获取 Key"
              />
            ))}
          </div>
        </Section>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
          <Link href="/" style={{
            padding: '10px 20px', borderRadius: 12, border: '1px solid var(--line-2)',
            background: '#fff', color: 'var(--ink-2)', fontSize: 13.5, fontWeight: 600,
            textDecoration: 'none', display: 'inline-flex', alignItems: 'center',
          }}>
            取消
          </Link>
          <button onClick={handleSave} style={{
            padding: '10px 24px', borderRadius: 12, border: 'none',
            background: saved ? 'var(--good)' : 'var(--ink)',
            color: '#fff', fontSize: 13.5, fontWeight: 600,
            transition: 'background .2s',
          }}>
            {saved ? '已保存 ✓' : '保存配置'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Section({ title, badge, desc, children }: {
  title: string; badge?: string; desc?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <div style={{ marginBottom: 40 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--ink)' }}>{title}</h2>
        {badge && (
          <span style={{
            padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700,
            background: badge === '免费' ? '#dcfce7' : 'var(--accent-soft)',
            color: badge === '免费' ? '#166534' : 'var(--accent-ink)',
          }}>{badge}</span>
        )}
      </div>
      {desc && <p style={{ margin: '0 0 20px', fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>{desc}</p>}
      <div style={{ background: '#fff', border: '1px solid var(--line-2)', borderRadius: 16, padding: '20px 20px', boxShadow: 'var(--shadow-soft)' }}>
        {children}
      </div>
    </div>
  )
}

function KeyInput({ label, labelColor, placeholder, value, onChange, docsUrl, docsLabel, accent, isTextarea }: {
  label: string; labelColor?: string; placeholder: string; value: string;
  onChange: (v: string) => void; docsUrl: string; docsLabel: string; accent?: boolean; isTextarea?: boolean
}) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <label style={{ fontSize: 13, fontWeight: 600, color: labelColor ?? 'var(--ink-2)', display: 'flex', alignItems: 'center', gap: 6 }}>
          {labelColor && (
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: labelColor, flexShrink: 0 }} />
          )}
          {label}
        </label>
        <a href={docsUrl} target="_blank" rel="noopener noreferrer"
          style={{ fontSize: 12, color: 'var(--accent)', textDecoration: 'none' }}>
          {docsLabel} →
        </a>
      </div>
      <div style={{
        display: 'flex', alignItems: isTextarea ? 'flex-start' : 'center',
        border: `1px solid ${accent ? 'rgba(47,91,255,.35)' : 'var(--line-2)'}`,
        borderRadius: 10, overflow: 'hidden',
        background: accent ? 'rgba(234,239,255,.25)' : '#fff',
      }}>
        {isTextarea ? (
          <textarea
            rows={3}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={placeholder}
            style={{
              flex: 1, border: 'none', outline: 'none', padding: '10px 12px',
              fontFamily: 'var(--font-mono)', fontSize: 11.5, resize: 'vertical',
              background: 'transparent', color: 'var(--ink)', lineHeight: 1.5,
            }}
          />
        ) : (
          <input
            type={show ? 'text' : 'password'}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={placeholder}
            style={{
              flex: 1, border: 'none', outline: 'none', padding: '10px 12px',
              fontFamily: 'var(--font-mono)', fontSize: 13,
              background: 'transparent', color: 'var(--ink)',
            }}
          />
        )}
        {!isTextarea && (
          <button onClick={() => setShow(s => !s)} style={{
            border: 'none', background: 'transparent', padding: '0 12px',
            color: 'var(--muted)', cursor: 'pointer', fontSize: 12,
          }}>
            {show ? '隐藏' : '显示'}
          </button>
        )}
        {value && (
          <button onClick={() => onChange('')} style={{
            border: 'none', background: 'transparent', padding: isTextarea ? '8px 10px' : '0 10px',
            color: 'var(--muted-2)', cursor: 'pointer', fontSize: 12, alignSelf: isTextarea ? 'flex-start' : 'auto',
          }}>✕</button>
        )}
      </div>
    </div>
  )
}
