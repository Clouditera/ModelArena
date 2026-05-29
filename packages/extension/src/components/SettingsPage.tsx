import React, { useState, useEffect, useRef } from 'react'
import { useArenaStore } from '@model-arena/core'
import type { ProviderName, CloudRouterVendor, RelayStationConfig } from '@model-arena/core'
import { saveToChromeStorage } from '../chromeStorage'
import { IconKey } from './Icons'
import iconAdd from '../../public/icons/添加.svg'

const MAX_STATIONS = 3

const PROVIDERS: { key: ProviderName; label: string; placeholder: string; docsUrl: string }[] = [
  { key: 'openai',    label: 'OpenAI (GPT)',     placeholder: 'sk-...',     docsUrl: 'https://platform.openai.com/api-keys' },
  { key: 'anthropic', label: 'Anthropic Claude', placeholder: 'sk-ant-...', docsUrl: 'https://console.anthropic.com/settings/keys' },
  { key: 'gemini',    label: 'Google Gemini',    placeholder: 'AIza...',    docsUrl: 'https://aistudio.google.com/app/apikey' },
  { key: 'deepseek',  label: 'DeepSeek',         placeholder: 'sk-...',     docsUrl: 'https://platform.deepseek.com/api_keys' },
  { key: 'moonshot',  label: 'Moonshot (Kimi)',  placeholder: 'sk-...',     docsUrl: 'https://platform.moonshot.cn/console/api-keys' },
  { key: 'qwen',      label: '阿里千问 (Qwen)',   placeholder: 'sk-...',     docsUrl: 'https://bailian.console.aliyun.com/' },
  { key: 'zhipu',     label: '智谱 GLM',          placeholder: '...',        docsUrl: 'https://open.bigmodel.cn/usercenter/apikeys' },
  { key: 'minimax',   label: 'MiniMax',           placeholder: 'eyJ...',     docsUrl: 'https://platform.minimaxi.com/user-center/basic-information/interface-key' },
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

export default function SettingsPage({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, refreshModels } = useArenaStore()

  const [mode, setMode] = useState<'direct' | 'relay'>(settings.keyMode ?? 'direct')
  const [keys, setKeys] = useState<Partial<Record<ProviderName, string>>>({})
  const [crKeys, setCrKeys] = useState<Partial<Record<CloudRouterVendor, string>>>({})
  // 统一 Key 中转站列表（最多 MAX_STATIONS 个），每项含 baseUrl / apiKey / defaultModels
  const [stations, setStations] = useState<RelayStationConfig[]>([{}])
  const [relayVendorKeys, setRelayVendorKeys] = useState<Partial<Record<ProviderName, string>>>({})
  const [saved, setSaved] = useState(false)
  const initialized = useRef(false)

  useEffect(() => {
    const hasRealSettings = !!(
      Object.keys(settings.apiKeys ?? {}).length ||
      Object.values(settings.cloudRouterKeys ?? {}).some(k => !!k) ||
      settings.relayBaseUrl ||
      settings.relayApiKey ||
      Object.values(settings.relayVendorKeys ?? {}).some(k => !!k)
    )
    if (initialized.current && !hasRealSettings) return
    initialized.current = true

    setMode(settings.keyMode ?? 'direct')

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

    // 加载中转站（优先从 relayStations，否则从旧字段兼容）
    const savedStations = settings.relayStations
    if (savedStations && savedStations.length > 0) {
      setStations(savedStations.map(s => ({
        ...s,
        apiKey: s.apiKey ? '••••••••' + s.apiKey.slice(-4) : '',
      })))
    } else {
      setStations([{
        baseUrl: settings.relayBaseUrl ?? '',
        apiKey: settings.relayApiKey ? '••••••••' + settings.relayApiKey.slice(-4) : '',
        defaultModels: settings.relayDefaultModels ?? [],
      }])
    }

    const maskedVendor: Partial<Record<ProviderName, string>> = {}
    for (const [k, v] of Object.entries(settings.relayVendorKeys ?? {})) {
      maskedVendor[k as ProviderName] = v ? '••••••••' + v.slice(-4) : ''
    }
    setRelayVendorKeys(maskedVendor)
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

    const newRelayVendorKeys: Partial<Record<ProviderName, string>> = { ...currentSettings.relayVendorKeys }
    for (const [k, v] of Object.entries(relayVendorKeys)) {
      const prov = k as ProviderName
      if (v && !v.startsWith('••••')) newRelayVendorKeys[prov] = v.trim()
      else if (!v) delete newRelayVendorKeys[prov]
    }

    // 解密中转站（masked key 保留旧值，新值直接用）
    const savedStations: RelayStationConfig[] = stations.map((s, idx) => {
      const prev = currentSettings.relayStations?.[idx]
      const apiKey = s.apiKey && !s.apiKey.startsWith('••••')
        ? s.apiKey.trim()
        : (s.apiKey ? (prev?.apiKey ?? currentSettings.relayApiKey) : undefined)
      return { baseUrl: s.baseUrl?.trim() || undefined, apiKey, defaultModels: s.defaultModels }
    })

    // 第一个中转站同步到旧字段（兼容 provider 层）
    const primary = savedStations[0] ?? {}

    const newSettings = {
      ...currentSettings,
      apiKeys: newApiKeys,
      cloudRouterKeys: newCrKeys,
      relayBaseUrl: primary.baseUrl,
      relayApiKey: primary.apiKey,
      relayDefaultModels: primary.defaultModels,
      relayKeyMode: Object.values(newRelayVendorKeys).some(v => !!v) ? 'per-vendor' as const : 'single' as const,
      relayVendorKeys: newRelayVendorKeys,
      keyMode: mode,
      relayStations: savedStations,
    }
    updateSettings(newSettings)
    await saveToChromeStorage(newSettings)
    refreshModels()
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg)', overflow: 'hidden' }}>

      {/* 顶栏 */}
      <header style={{
        height: 52, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px',
        background: 'rgba(255,255,255,.9)', backdropFilter: 'blur(8px)',
        borderBottom: '1px solid var(--line)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            onClick={onBack}
            className="sidebar-btn"
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              padding: '6px 12px', borderRadius: 8,
              border: '1px solid var(--line-2)', background: '#fff',
              color: 'var(--muted)', fontSize: 12.5, fontWeight: 500,
              cursor: 'pointer', transition: 'all .15s',
            }}
          >
            ← 返回
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconKey size={16} />
            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>配置 API Key</span>
          </div>
        </div>
        <button
          onClick={handleSave}
          className="save-btn"
          style={{
            padding: '8px 20px', borderRadius: 9, border: 'none',
            background: saved ? '#16a34a' : 'var(--accent)',
            color: '#fff', fontSize: 13, fontWeight: 600,
            cursor: 'pointer', transition: 'background .2s',
          }}
        >
          {saved ? '已保存 ✓' : '保存配置'}
        </button>
      </header>

      {/* 模式切换 */}
      <div style={{ padding: '16px 24px 0', maxWidth: 900, width: '100%', margin: '0 auto', boxSizing: 'border-box' }}>
        <div style={{
          display: 'inline-flex', gap: 5, padding: 4,
          border: '1px solid var(--line-2)', borderRadius: 11,
          background: '#f5f6fa',
        }}>
          <button
            onClick={() => setMode('direct')}
            data-active={mode === 'direct' ? 'true' : 'false'}
            className="mode-btn"
            style={{
              padding: '7px 20px', borderRadius: 7, fontSize: 13, fontWeight: 600,
              border: mode === 'direct' ? '1px solid #2f5bff' : '1px solid transparent',
              background: mode === 'direct' ? 'rgba(47,91,255,.10)' : 'transparent',
              color: mode === 'direct' ? '#2f5bff' : 'var(--muted)',
              cursor: mode === 'direct' ? 'default' : 'pointer',
              transition: 'all .15s',
            }}
          >
            厂商直连
          </button>
          <button
            onClick={() => setMode('relay')}
            data-active={mode === 'relay' ? 'true' : 'false'}
            className="mode-btn"
            style={{
              padding: '7px 20px', borderRadius: 7, fontSize: 13, fontWeight: 600,
              border: mode === 'relay' ? '1px solid #2f5bff' : '1px solid transparent',
              background: mode === 'relay' ? 'rgba(47,91,255,.10)' : 'transparent',
              color: mode === 'relay' ? '#2f5bff' : 'var(--muted)',
              cursor: mode === 'relay' ? 'default' : 'pointer',
              transition: 'all .15s',
            }}
          >
            三方中转
          </button>
        </div>
      </div>

      {/* 内容区 */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px 48px' }}>
        <div style={{ maxWidth: 900, margin: '0 auto' }}>
          {mode === 'direct' ? (
          <DirectPanel keys={keys} setKeys={setKeys} />
          ) : (
            <RelayPanel
              stations={stations} setStations={setStations}
              relayVendorKeys={relayVendorKeys} setRelayVendorKeys={setRelayVendorKeys}
            />
          )}
        </div>
      </div>
    </div>
  )
}

/* ── 厂商直连面板 ──────────────────────────────────────────── */

function DirectPanel({
  keys, setKeys,
}: {
  keys: Partial<Record<ProviderName, string>>
  setKeys: React.Dispatch<React.SetStateAction<Partial<Record<ProviderName, string>>>>
}) {
  return (
    <Column
      title="各厂商直连 API Key"
      accent="#0f1626"
      desc="直接调用各厂商 API，延迟最低。"
    >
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
    </Column>
  )
}

/* ── 三方中转面板 ──────────────────────────────────────────── */

/* 模型树数据 */
const RELAY_MODEL_TREE: { vendor: string; label: string; color: string; models: string[] }[] = [
  { vendor: 'openai',    label: 'OpenAI',   color: '#0f1626', models: ['gpt-5.2','gpt-5.3-codex','gpt-5.3-codex-spark','gpt-5.4','gpt-5.4-mini','gpt-5.5'] },
  { vendor: 'gemini',   label: 'Gemini',   color: '#1a73e8', models: ['gemini-2.5-flash','gemini-2.5-flash-thinking','gemini-2.5-pro','gemini-3-flash-preview','gemini-3-pro-preview','gemini-3.1-pro-preview'] },
  { vendor: 'claude',   label: 'Claude',   color: '#c85c1a', models: ['claude-haiku-4-5-20251001','claude-opus-4-6','claude-opus-4-7','claude-sonnet-4-6'] },
  { vendor: 'deepseek', label: 'DeepSeek', color: '#2b5ce6', models: ['deepseek-v3.2','deepseek-v4-flash','deepseek-v4-pro'] },
  { vendor: 'glm',      label: 'GLM',      color: '#0062cc', models: ['glm-5','glm-5-turbo','glm-5.1'] },
  { vendor: 'kimi',     label: 'Kimi',     color: '#7c3aed', models: ['kimi-k2.5','kimi-k2.6'] },
  { vendor: 'minimax',  label: 'MiniMax',  color: '#059669', models: ['minimax-m2.5','minimax-m2.7'] },
]

/* 模型树选择弹窗 */
function ModelTreePicker({
  selected,
  onConfirm,
  onClose,
}: {
  selected: string[]
  onConfirm: (models: string[]) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<string[]>(selected)
  const [expanded, setExpanded] = useState<string[]>(RELAY_MODEL_TREE.map(g => g.vendor))

  const toggle = (modelId: string) => {
    setDraft(prev =>
      prev.includes(modelId) ? prev.filter(m => m !== modelId) : [...prev, modelId]
    )
  }

  const toggleVendor = (vendor: string) => {
    setExpanded(prev =>
      prev.includes(vendor) ? prev.filter(v => v !== vendor) : [...prev, vendor]
    )
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,.45)',
    }} onClick={onClose}>
      <div style={{
        background: '#fff', borderRadius: 16, boxShadow: '0 8px 40px rgba(0,0,0,.18)',
        width: 420, maxHeight: '80vh', display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
      }} onClick={e => e.stopPropagation()}>
        {/* 标题栏 */}
        <div style={{
          padding: '16px 18px 14px', borderBottom: '1px solid var(--line)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
        }}>
          <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>选择默认模型</span>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            已选 {draft.length} 个
          </span>
        </div>

        {/* 树列表 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 0' }}>
          {RELAY_MODEL_TREE.map(group => (
            <div key={group.vendor}>
              {/* 厂商行 */}
              <div
                onClick={() => toggleVendor(group.vendor)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '7px 18px', cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <span style={{
                  display: 'inline-block', width: 8, height: 8, borderRadius: '50%',
                  background: group.color, flexShrink: 0,
                }} />
                <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink)', flex: 1 }}>{group.label}</span>
                <span style={{ fontSize: 11, color: 'var(--muted)', transform: expanded.includes(group.vendor) ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}>▶</span>
              </div>

              {/* 模型列表 */}
              {expanded.includes(group.vendor) && group.models.map(modelId => {
                const isSelected = draft.includes(modelId)
                return (
                  <div
                    key={modelId}
                    onClick={() => toggle(modelId)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '6px 18px 6px 34px', cursor: 'pointer',
                      background: isSelected ? 'rgba(47,91,255,.06)' : 'transparent',
                      transition: 'background .1s',
                    }}
                  >
                    <span style={{
                      width: 15, height: 15, borderRadius: 4, flexShrink: 0,
                      border: isSelected ? 'none' : '1.5px solid var(--line-2)',
                      background: isSelected ? '#2f5bff' : 'transparent',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      {isSelected && <span style={{ color: '#fff', fontSize: 10, lineHeight: 1 }}>✓</span>}
                    </span>
                    <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--ink)' }}>{modelId}</span>
                  </div>
                )
              })}
            </div>
          ))}
        </div>

        {/* 底部按钮 */}
        <div style={{
          padding: '12px 18px', borderTop: '1px solid var(--line)',
          display: 'flex', gap: 10, justifyContent: 'flex-end', flexShrink: 0,
        }}>
          <button onClick={onClose} style={{
            padding: '8px 18px', borderRadius: 9, border: '1px solid var(--line-2)',
            background: '#fff', color: 'var(--muted)', fontSize: 13, cursor: 'pointer',
          }}>取消</button>
          <button onClick={() => { onConfirm(draft); onClose() }} style={{
            padding: '8px 18px', borderRadius: 9, border: 'none',
            background: '#2f5bff', color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer',
          }}>确定</button>
        </div>
      </div>
    </div>
  )
}

function RelayPanel({
  stations, setStations,
  relayVendorKeys, setRelayVendorKeys,
}: {
  stations: RelayStationConfig[]
  setStations: React.Dispatch<React.SetStateAction<RelayStationConfig[]>>
  relayVendorKeys: Partial<Record<ProviderName, string>>
  setRelayVendorKeys: React.Dispatch<React.SetStateAction<Partial<Record<ProviderName, string>>>>
}) {
  const [pickerIdx, setPickerIdx] = useState<number | null>(null)
  const [addLimitHint, setAddLimitHint] = useState(false)

  const updateStation = (idx: number, patch: Partial<RelayStationConfig>) => {
    setStations(prev => prev.map((s, i) => i === idx ? { ...s, ...patch } : s))
  }
  const addStation = () => {
    if (stations.length >= MAX_STATIONS) {
      setAddLimitHint(true)
      setTimeout(() => setAddLimitHint(false), 2500)
      return
    }
    setStations(prev => [...prev, {}])
  }
  const removeStation = (idx: number) => {
    setStations(prev => prev.filter((_, i) => i !== idx))
  }

  const sectionStyle: React.CSSProperties = {
    background: '#fff', border: '1px solid var(--line-2)', borderRadius: 14,
    padding: '16px 14px', boxShadow: 'var(--shadow-soft)',
    display: 'flex', flexDirection: 'column', gap: 14,
  }
  const labelStyle: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: 'var(--ink)' }
  const descStyle: React.CSSProperties = { fontSize: 11.5, color: 'var(--muted)', marginBottom: 12, lineHeight: 1.5 }

  return (
    <>
      {pickerIdx !== null && (
        <ModelTreePicker
          selected={stations[pickerIdx]?.defaultModels ?? []}
          onConfirm={models => updateStation(pickerIdx, { defaultModels: models })}
          onClose={() => setPickerIdx(null)}
        />
      )}

      <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start' }}>

        {/* ── 左列：统一 Key ── */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* 列标题行 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ width: 3, height: 16, borderRadius: 2, background: '#0891b2', flexShrink: 0 }} />
              <span style={labelStyle}>统一 Key</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {addLimitHint && (
                <span style={{ fontSize: 11, color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '2px 8px' }}>
                  目前只支持 {MAX_STATIONS} 个中转站
                </span>
              )}
              <button
                onClick={addStation}
                title="添加中转站"
                style={{
                  border: 'none', background: 'transparent',
                  cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center',
                  opacity: stations.length >= MAX_STATIONS ? 0.35 : 1,
                }}
              >
                <img src={iconAdd} alt="添加" style={{ width: 18, height: 18 }} />
              </button>
            </div>
          </div>
          <p style={descStyle}>一个 Key 路由所有模型，适合大多数中转站。</p>

          {/* 中转站卡片列表 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {stations.map((station, idx) => (
              <div key={idx} style={{ ...sectionStyle, position: 'relative' }}>
                {/* 卡片序号 + 删除按钮 */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#0891b2' }}>
                    中转站 {idx + 1}
                  </span>
                  {stations.length > 1 && (
                    <button
                      onClick={() => removeStation(idx)}
                      title="删除此中转站"
                      style={{
                        border: 'none', background: 'transparent',
                        color: 'var(--muted-2)', cursor: 'pointer',
                        fontSize: 13, padding: '0 2px', lineHeight: 1,
                      }}
                    >✕</button>
                  )}
                </div>

                {/* Base URL */}
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 5 }}>Base URL</div>
                  <input
                    type="text"
                    value={station.baseUrl ?? ''}
                    onChange={e => updateStation(idx, { baseUrl: e.target.value })}
                    placeholder="https://api.apiyi.com/v1"
                    style={{
                      width: '100%', boxSizing: 'border-box',
                      padding: '9px 11px', borderRadius: 9,
                      border: '1px solid rgba(8,145,178,.35)',
                      background: 'rgba(236,254,255,.3)',
                      fontFamily: 'var(--font-mono)', fontSize: 12,
                      color: 'var(--ink)', outline: 'none',
                    }}
                  />
                </div>

                {/* API Key */}
                <KeyInput
                  label="API Key"
                  placeholder="sk-..."
                  value={station.apiKey ?? ''}
                  onChange={v => updateStation(idx, { apiKey: v })}
                  docsUrl="https://api.apiyi.com/"
                  docsLabel="获取"
                />

                {/* 默认模型 */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>默认模型</div>
                    <button
                      onClick={() => setPickerIdx(idx)}
                      style={{
                        padding: '4px 12px', borderRadius: 7, fontSize: 12,
                        border: '1px solid rgba(8,145,178,.35)', background: 'rgba(236,254,255,.4)',
                        color: '#0891b2', cursor: 'pointer', fontWeight: 600,
                      }}
                    >选择模型 →</button>
                  </div>
                  {!station.defaultModels?.length ? (
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', fontStyle: 'italic' }}>
                      未选择，将使用系统默认模型列表
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {station.defaultModels.map(m => {
                        const group = RELAY_MODEL_TREE.find(g => g.models.includes(m))
                        return (
                          <span key={m} style={{
                            display: 'inline-flex', alignItems: 'center', gap: 4,
                            padding: '3px 8px', borderRadius: 6,
                            background: group ? group.color + '18' : '#f1f5f9',
                            border: `1px solid ${group ? group.color + '40' : 'var(--line-2)'}`,
                            fontSize: 11, fontFamily: 'var(--font-mono)',
                            color: group?.color ?? 'var(--ink)',
                          }}>
                            {m}
                            <button
                              onClick={() => updateStation(idx, { defaultModels: station.defaultModels!.filter(x => x !== m) })}
                              style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, fontSize: 11, opacity: .7 }}
                            >✕</button>
                          </span>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 分隔线 */}
        <div style={{ flex: '0 0 1px', alignSelf: 'stretch', background: 'var(--line-2)', marginTop: 4 }} />

        {/* ── 右列：按厂商独立 Key ── */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 2 }}>
            <span style={{ width: 3, height: 16, borderRadius: 2, background: '#6366f1', flexShrink: 0 }} />
            <span style={labelStyle}>按厂商独立 Key</span>
          </div>
          <p style={descStyle}>每个厂商使用单独的 Key，优先级高于统一 Key。配置了哪个厂商的 Key，该厂商模型即可用。</p>
          <div style={sectionStyle}>
            {/* Per-vendor Base URL */}
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 5 }}>Base URL（共用）</div>
              <input
                type="text"
                value={stations[0]?.baseUrl ?? ''}
                onChange={e => updateStation(0, { baseUrl: e.target.value })}
                placeholder="https://api.apiyi.com/v1"
                style={{
                  width: '100%', boxSizing: 'border-box',
                  padding: '9px 11px', borderRadius: 9,
                  border: '1px solid rgba(99,102,241,.3)',
                  background: 'rgba(238,242,255,.3)',
                  fontFamily: 'var(--font-mono)', fontSize: 12,
                  color: 'var(--ink)', outline: 'none',
                }}
              />
            </div>
            {/* 各厂商 Key */}
            {PROVIDERS.map(p => (
              <KeyInput
                key={p.key}
                label={p.label}
                placeholder={p.placeholder}
                value={relayVendorKeys[p.key] ?? ''}
                onChange={v => setRelayVendorKeys(prev => ({ ...prev, [p.key]: v }))}
                docsUrl={p.docsUrl}
                docsLabel="获取 Key"
              />
            ))}
          </div>
        </div>

      </div>
    </>
  )
}

/* ── 公共组件 ─────────────────────────────────────────────── */

function Column({ title, badge, accent = 'var(--ink)', desc, hint, children }: {
  title: string; badge?: string; accent?: string; desc?: React.ReactNode; hint?: string; children: React.ReactNode
}) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5 }}>
        <span style={{ width: 3, height: 16, borderRadius: 2, background: accent, flexShrink: 0 }} />
        <h2 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>{title}</h2>
        {badge && (
          <span style={{
            padding: '2px 7px', borderRadius: 999, fontSize: 10.5, fontWeight: 700,
            background: '#ede9fe', color: '#5b21b6',
          }}>{badge}</span>
        )}
      </div>
      {desc && <p style={{ margin: '0 0 14px', fontSize: 12, color: 'var(--muted)', lineHeight: 1.6 }}>{desc}</p>}
      <div style={{
        background: '#fff', border: '1px solid var(--line-2)', borderRadius: 14,
        padding: '16px 14px', boxShadow: 'var(--shadow-soft)',
        display: 'flex', flexDirection: 'column', gap: 14,
      }}>
        {children}
        {hint && (
          <div style={{
            marginTop: 2, padding: '6px 10px', borderRadius: 8,
            background: 'var(--accent-soft)', fontSize: 11, color: 'var(--accent-ink)',
          }}>
            {hint}
          </div>
        )}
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
        <label style={{ fontSize: 12, fontWeight: 600, color: labelColor ?? 'var(--ink-2)', display: 'flex', alignItems: 'center', gap: 5 }}>
          {labelColor && (
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: labelColor, flexShrink: 0 }} />
          )}
          {label}
        </label>
        <a href={docsUrl} target="_blank" rel="noopener noreferrer"
          style={{ fontSize: 11, color: 'var(--accent)', textDecoration: 'none' }}>
          {docsLabel} →
        </a>
      </div>
      <div style={{
        display: 'flex', alignItems: 'center',
        border: `1px solid ${accent ? 'rgba(99,102,241,.35)' : 'var(--line-2)'}`,
        borderRadius: 9, overflow: 'hidden',
        background: accent ? 'rgba(238,242,255,.3)' : '#fff',
      }}>
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          style={{
            flex: 1, border: 'none', outline: 'none', padding: '8px 10px',
            fontFamily: 'var(--font-mono)', fontSize: 12,
            background: 'transparent', color: 'var(--ink)',
          }}
        />
        <button onClick={() => setShow(s => !s)} style={{
          border: 'none', background: 'transparent', padding: '0 8px',
          color: 'var(--muted)', cursor: 'pointer', fontSize: 11,
        }}>
          {show ? '隐藏' : '显示'}
        </button>
        {value && (
          <button onClick={() => onChange('')} style={{
            border: 'none', background: 'transparent', padding: '0 7px',
            color: 'var(--muted-2)', cursor: 'pointer', fontSize: 11,
          }}>✕</button>
        )}
      </div>
    </div>
  )
}
