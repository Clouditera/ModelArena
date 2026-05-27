import React, { useState, useEffect, useRef } from 'react'
import { useArenaStore } from '@model-arena/core'
import type { ProviderName, CloudRouterVendor } from '@model-arena/core'
import { initChromeStorage, saveToChromeStorage } from '../../chromeStorage'

const PROVIDERS: { key: ProviderName; label: string; placeholder: string; docsUrl: string }[] = [
  { key: 'openai',    label: 'OpenAI',          placeholder: 'sk-...',     docsUrl: 'https://platform.openai.com/api-keys' },
  { key: 'anthropic', label: 'Anthropic Claude', placeholder: 'sk-ant-...', docsUrl: 'https://console.anthropic.com/settings/keys' },
  { key: 'gemini',    label: 'Google Gemini',    placeholder: 'AIza...',    docsUrl: 'https://aistudio.google.com/app/apikey' },
  { key: 'deepseek',  label: 'DeepSeek',         placeholder: 'sk-...',     docsUrl: 'https://platform.deepseek.com/api_keys' },
  { key: 'moonshot',  label: 'Moonshot (Kimi)',  placeholder: 'sk-...',     docsUrl: 'https://platform.moonshot.cn/console/api-keys' },
  { key: 'qwen',      label: '阿里云千问',        placeholder: 'sk-...',     docsUrl: 'https://bailian.console.aliyun.com/' },
  { key: 'zhipu',     label: '智谱 GLM',          placeholder: '...',        docsUrl: 'https://open.bigmodel.cn/usercenter/apikeys' },
]

const CR_VENDORS: { key: CloudRouterVendor; label: string; placeholder: string; color: string }[] = [
  { key: 'claude',   label: 'Claude (Anthropic)',  placeholder: 'cr-...',  color: '#c85c1a' },
  { key: 'gpt',      label: 'GPT (OpenAI)',         placeholder: 'cr-...',  color: '#0f1626' },
  { key: 'gemini',   label: 'Gemini (Google)',      placeholder: 'cr-...',  color: '#1a73e8' },
  { key: 'deepseek', label: 'DeepSeek',             placeholder: 'cr-...',  color: '#2b5ce6' },
  { key: 'kimi',     label: 'Kimi (Moonshot)',      placeholder: 'cr-...',  color: '#7c3aed' },
  { key: 'glm',      label: 'GLM (智谱)',            placeholder: 'cr-...',  color: '#0062cc' },
  { key: 'minimax',  label: 'MiniMax',              placeholder: 'cr-...',  color: '#059669' },
]

export default function OptionsApp() {
  const { settings, updateSettings, refreshModels } = useArenaStore()
  const [keys, setKeys] = useState<Partial<Record<ProviderName, string>>>({})
  const [crKeys, setCrKeys] = useState<Partial<Record<CloudRouterVendor, string>>>({})
  const [saved, setSaved] = useState(false)
  const initialized = useRef(false)

  useEffect(() => {
    initChromeStorage()
  }, [])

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
  }, [settings])

  const handleSave = async () => {
    const currentSettings = useArenaStore.getState().settings

    const newApiKeys = { ...currentSettings.apiKeys }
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

    const newSettings = { ...currentSettings, apiKeys: newApiKeys, cloudRouterKeys: newCrKeys }
    updateSettings(newSettings)
    await saveToChromeStorage(newSettings)
    refreshModels()
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', fontFamily: 'var(--font-sans)' }}>
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '32px 20px 64px' }}>
        {/* 品牌头 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 32 }}>
          <span style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'linear-gradient(140deg,#2f5bff,#7a3dff)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 800, fontSize: 14,
          }}>M</span>
          <span style={{ fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>ModelArena 设置</span>
        </div>

        {/* CloudRouter 分厂商 Key */}
        <Section
          title="CloudRouter Key（按厂商配置）"
          badge="推荐"
          desc={
            <>
              在{' '}
              <a href="https://www.cloudrouter.online/" target="_blank" rel="noopener noreferrer"
                style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
                cloudrouter.online
              </a>{' '}
              注册后，每个厂商需要单独申请一个 Key，分别填入下方对应位置。
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
          <div style={{ marginTop: 14, padding: '7px 10px', borderRadius: 8, background: 'var(--accent-soft)', fontSize: 11.5, color: 'var(--accent-ink)' }}>
            每个 Key 只支持对应厂商的模型。已配置的厂商将显示为可用状态。
          </div>
        </Section>

        {/* 各厂商直连 Key */}
        <Section
          title="各厂商直连 API Key"
          desc="直连各厂商 API，延迟更低。已配置直连 Key 的厂商会自动覆盖 CloudRouter 同厂商配置。"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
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
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5 }}>
        <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--ink)' }}>{title}</h2>
        {badge && (
          <span style={{
            padding: '2px 7px', borderRadius: 999, fontSize: 10.5, fontWeight: 700,
            background: 'var(--accent-soft)', color: 'var(--accent-ink)',
          }}>{badge}</span>
        )}
      </div>
      {desc && <p style={{ margin: '0 0 16px', fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.6 }}>{desc}</p>}
      <div style={{ background: '#fff', border: '1px solid var(--line-2)', borderRadius: 14, padding: '18px 16px', boxShadow: 'var(--shadow-soft)' }}>
        {children}
      </div>
    </div>
  )
}

function KeyInput({ label, labelColor, placeholder, value, onChange, docsUrl, docsLabel, accent }: {
  label: string; labelColor?: string; placeholder: string; value: string;
  onChange: (v: string) => void; docsUrl: string; docsLabel: string; accent?: boolean
}) {
  const [show, setShow] = useState(false)
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
        <label style={{ fontSize: 12.5, fontWeight: 600, color: labelColor ?? 'var(--ink-2)', display: 'flex', alignItems: 'center', gap: 6 }}>
          {labelColor && (
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: labelColor, flexShrink: 0 }} />
          )}
          {label}
        </label>
        <a href={docsUrl} target="_blank" rel="noopener noreferrer"
          style={{ fontSize: 11.5, color: 'var(--accent)', textDecoration: 'none' }}>
          {docsLabel} →
        </a>
      </div>
      <div style={{
        display: 'flex', alignItems: 'center',
        border: `1px solid ${accent ? 'rgba(47,91,255,.35)' : 'var(--line-2)'}`,
        borderRadius: 9, overflow: 'hidden',
        background: accent ? 'rgba(234,239,255,.25)' : '#fff',
      }}>
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          style={{
            flex: 1, border: 'none', outline: 'none', padding: '9px 11px',
            fontFamily: 'var(--font-mono)', fontSize: 12.5,
            background: 'transparent', color: 'var(--ink)',
          }}
        />
        <button onClick={() => setShow(s => !s)} style={{
          border: 'none', background: 'transparent', padding: '0 10px',
          color: 'var(--muted)', cursor: 'pointer', fontSize: 11.5,
        }}>
          {show ? '隐藏' : '显示'}
        </button>
        {value && (
          <button onClick={() => onChange('')} style={{
            border: 'none', background: 'transparent', padding: '0 8px',
            color: 'var(--muted-2)', cursor: 'pointer', fontSize: 11.5,
          }}>✕</button>
        )}
      </div>
    </div>
  )
}
