import React, { useState, useEffect, useRef } from 'react'
import { useArenaStore } from '@model-arena/core'
import type { RelayStationConfig } from '@model-arena/core'
import { saveToChromeStorage } from '../chromeStorage'
import { IconKey } from './Icons'
import Tooltip from './Tooltip'
import iconAdd from '../../public/icons/添加.svg'

const MAX_STATIONS = 8

export default function SettingsPage({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, refreshModels } = useArenaStore()

  const [stations, setStations] = useState<RelayStationConfig[]>([{}])
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const initialized = useRef(false)

  useEffect(() => {
    const hasRealSettings = !!(
      settings.relayBaseUrl ||
      settings.relayApiKey
    )
    if (initialized.current && !hasRealSettings) return
    initialized.current = true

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
  }, [settings])

  const handleSave = async () => {
    const currentSettings = useArenaStore.getState().settings

    // 1. 每个渠道的 Base URL 和 API Key 都不能为空，且 Base URL 必须是合法网址
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i]
      const channelName = s.name || `渠道${i + 1}`

      const baseUrl = (s.baseUrl ?? '').trim()
      if (!baseUrl) {
        setSaveError(`「${channelName}」的 Base URL 不能为空`)
        return
      }
      if (!isValidHttpUrl(baseUrl)) {
        setSaveError(`「${channelName}」的 Base URL 格式不正确，应为类似 https://console.cloudrouter.online/v1 的网址`)
        return
      }

      // API Key 校验：用户新输入的值非空 OR 显示的是掩码且历史里有有效 key
      const apiKeyInput = (s.apiKey ?? '').trim()
      const prevKey = currentSettings.relayStations?.[i]?.apiKey ?? currentSettings.relayApiKey ?? ''
      const isMasked = apiKeyInput.startsWith('••••')
      const hasKey = isMasked ? !!prevKey : apiKeyInput.length > 0
      if (!hasKey) {
        setSaveError(`「${channelName}」的 API Key 不能为空`)
        return
      }

      // 至少选择一个模型
      if (!s.defaultModels || s.defaultModels.length === 0) {
        setSaveError(`「${channelName}」至少需要选择一个模型`)
        return
      }
    }

    // 2. 检查重复模型
    const seen = new Map<string, string>()
    for (const s of stations) {
      const channelName = s.name || `渠道${stations.indexOf(s) + 1}`
      for (const modelId of s.defaultModels ?? []) {
        if (seen.has(modelId)) {
          setSaveError(`模型 "${modelId}" 同时出现在「${seen.get(modelId)}」和「${channelName}」中，每个模型只能分配给一个渠道`)
          return
        }
        seen.set(modelId, channelName)
      }
    }

    const savedStations: RelayStationConfig[] = stations.map((s, idx) => {
      const prev = currentSettings.relayStations?.[idx]
      const apiKey = s.apiKey && !s.apiKey.startsWith('••••')
        ? s.apiKey.trim()
        : (s.apiKey ? (prev?.apiKey ?? currentSettings.relayApiKey) : undefined)
      return { name: s.name, baseUrl: s.baseUrl?.trim() || undefined, apiKey, defaultModels: s.defaultModels }
    })

    const primary = savedStations[0] ?? {}

    const newSettings = {
      ...currentSettings,
      relayBaseUrl: primary.baseUrl,
      relayApiKey: primary.apiKey,
      relayDefaultModels: primary.defaultModels,
      relayKeyMode: 'single' as const,
      keyMode: 'relay' as const,
      relayStations: savedStations,
    }
    updateSettings(newSettings)
    await saveToChromeStorage(newSettings)
    refreshModels()
    setSaveError(null)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  // Base URL 必须是合法 http/https URL
  function isValidHttpUrl(url: string): boolean {
    try {
      const u = new URL(url)
      return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname
    } catch {
      return false
    }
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
          <button onClick={onBack} className="sidebar-btn" style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '6px 12px', borderRadius: 8,
            border: '1px solid var(--line-2)', background: '#fff',
            color: 'var(--muted)', fontSize: 12.5, fontWeight: 500,
            cursor: 'pointer', transition: 'all .15s',
          }}>← 返回</button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconKey size={16} />
            <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>配置 API Key</span>
          </div>
        </div>
        <button onClick={handleSave} className="save-btn" style={{
          padding: '8px 20px', borderRadius: 9, border: 'none',
          background: saved ? '#16a34a' : 'var(--accent)',
          color: '#fff', fontSize: 13, fontWeight: 600,
          cursor: 'pointer', transition: 'background .2s',
        }}>
          {saved ? '已保存 ✓' : '保存配置'}
        </button>
      </header>

      {/* 错误提示 */}
      {saveError && (
        <div style={{ maxWidth: 780, margin: '12px auto 0', padding: '0 24px', width: '100%', boxSizing: 'border-box' }}>
          <div style={{
            padding: '10px 14px',
            borderRadius: 9, background: '#fef2f2', border: '1px solid #fecaca',
            color: '#b91c1c', fontSize: 12.5, lineHeight: 1.5,
            display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10,
          }}>
            <span>⚠ {saveError}</span>
            <button onClick={() => setSaveError(null)} style={{
              border: 'none', background: 'transparent', color: '#b91c1c',
              cursor: 'pointer', fontSize: 14, padding: 0, flexShrink: 0, lineHeight: 1,
            }}>✕</button>
          </div>
        </div>
      )}

      {/* 内容区 */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px 48px' }}>
        <div style={{ maxWidth: 780, margin: '0 auto' }}>
          <RelayPanel stations={stations} setStations={setStations} />
          <PrivacyFooter />
        </div>
      </div>
    </div>
  )
}

/* ── 隐私政策页脚 ─────────────────────────────────────────── */

const PRIVACY_URL_ZH = 'https://github.com/Clouditera/ModelArena/blob/main/PRIVACY.md'
const PRIVACY_URL_EN = 'https://github.com/Clouditera/ModelArena/blob/main/PRIVACY.en.md'

function PrivacyFooter() {
  const linkStyle: React.CSSProperties = {
    color: 'var(--accent)', textDecoration: 'none', fontWeight: 600,
  }
  return (
    <div style={{
      marginTop: 28, paddingTop: 16,
      borderTop: '1px solid var(--line)',
      fontSize: 12, color: 'var(--muted)', lineHeight: 1.6,
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap',
    }}>
      <span>API Key 与对话记录仅保存在本机浏览器中，不会上传至我们的服务器。</span>
      <span style={{ display: 'inline-flex', gap: 8 }}>
        <a href={PRIVACY_URL_ZH} target="_blank" rel="noopener noreferrer" style={linkStyle}>
          隐私政策
        </a>
        <span style={{ color: 'var(--line-2)' }}>·</span>
        <a href={PRIVACY_URL_EN} target="_blank" rel="noopener noreferrer" style={linkStyle}>
          Privacy Policy
        </a>
      </span>
    </div>
  )
}

/* ── 三方中转面板 ──────────────────────────────────────────── */

/* 模型树数据 */
const RELAY_MODEL_TREE: { vendor: string; label: string; color: string; models: string[] }[] = [
  { vendor: 'openai',    label: 'OpenAI',   color: '#0f1626', models: ['gpt-5.5','gpt-5.4','gpt-5.4-mini','gpt-5.3-codex','gpt-5.3-codex-spark','gpt-5.2'] },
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
}: {
  stations: RelayStationConfig[]
  setStations: React.Dispatch<React.SetStateAction<RelayStationConfig[]>>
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

      <div>

        {/* 标题行 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <span style={{ width: 3, height: 16, borderRadius: 2, background: '#0891b2', flexShrink: 0 }} />
            <span style={labelStyle}>访问渠道配置</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {addLimitHint && (
              <span style={{ fontSize: 11, color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '2px 8px' }}>
                目前只支持 {MAX_STATIONS} 个渠道
              </span>
            )}
            <Tooltip label="添加渠道" placement="left" disabled={stations.length >= MAX_STATIONS}>
              <button
                onClick={addStation}
                aria-label="添加渠道"
                style={{
                  border: 'none', background: 'transparent',
                  cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center',
                  opacity: stations.length >= MAX_STATIONS ? 0.35 : 1,
                }}
              >
                <img src={iconAdd} alt="添加" style={{ width: 18, height: 18 }} />
              </button>
            </Tooltip>
          </div>
        </div>
        <p style={descStyle}>单个模型在所有渠道中只能配置一次，请勿重复配置。</p>

        {/* 渠道卡片列表 */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {stations.map((station, idx) => (
            <ChannelCard
              key={idx}
              idx={idx}
              station={station}
              canDelete={stations.length > 1}
              sectionStyle={sectionStyle}
              onUpdate={patch => updateStation(idx, patch)}
              onRemove={() => removeStation(idx)}
              onPickModels={() => setPickerIdx(idx)}
            />
          ))}
        </div>

      </div>
    </>
  )
}

function ChannelCard({ idx, station, canDelete, sectionStyle, onUpdate, onRemove, onPickModels }: {
  idx: number
  station: RelayStationConfig
  canDelete: boolean
  sectionStyle: React.CSSProperties
  onUpdate: (patch: Partial<RelayStationConfig>) => void
  onRemove: () => void
  onPickModels: () => void
}) {
  const defaultName = `渠道${idx + 1}`
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const inputRef = React.useRef<HTMLInputElement>(null)

  const startEdit = () => {
    setDraft(station.name ?? defaultName)
    setEditing(true)
    setTimeout(() => inputRef.current?.select(), 0)
  }
  const commitEdit = () => {
    const trimmed = draft.trim()
    onUpdate({ name: trimmed || undefined })
    setEditing(false)
  }

  return (
    <div style={{ ...sectionStyle, position: 'relative' }}>
      {/* 渠道名 + 删除 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        {editing ? (
          <input
            ref={inputRef}
            value={draft}
            onChange={e => setDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={e => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') setEditing(false) }}
            style={{
              fontSize: 12, fontWeight: 700, color: '#0891b2',
              border: 'none', borderBottom: '1.5px solid #0891b2',
              outline: 'none', background: 'transparent',
              padding: '1px 2px', width: 120,
            }}
          />
        ) : (
          <Tooltip label="点击重命名" placement="right">
            <span
              onClick={startEdit}
              style={{
                fontSize: 12, fontWeight: 700, color: '#0891b2',
                cursor: 'text', display: 'flex', alignItems: 'center', gap: 5,
              }}
            >
              {station.name || defaultName}
              <span style={{ fontSize: 10, opacity: 0.5, fontWeight: 400 }}>✎</span>
            </span>
          </Tooltip>
        )}
        {canDelete && (
          <Tooltip label="删除此渠道" placement="left">
            <button
              onClick={onRemove}
              aria-label="删除此渠道"
              style={{
                border: 'none', background: 'transparent',
                color: 'var(--muted-2)', cursor: 'pointer',
                fontSize: 13, padding: '0 2px', lineHeight: 1,
              }}
            >✕</button>
          </Tooltip>
        )}
      </div>

      {/* Base URL + API Key 同排 */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 5 }}>Base URL</div>
          <input
            type="text"
            value={station.baseUrl ?? ''}
            onChange={e => onUpdate({ baseUrl: e.target.value })}
            placeholder="https://console.cloudrouter.online/v1"
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: '8px 10px', borderRadius: 9,
              border: '1px solid rgba(8,145,178,.35)',
              background: 'rgba(236,254,255,.3)',
              fontFamily: 'var(--font-mono)', fontSize: 12,
              color: 'var(--ink)', outline: 'none',
            }}
          />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <KeyInput
            label="API Key"
            placeholder="sk-..."
            value={station.apiKey ?? ''}
            onChange={v => onUpdate({ apiKey: v })}
            docsUrl="https://console.cloudrouter.online/"
            docsLabel="获取"
          />
        </div>
      </div>

      {/* 默认模型 */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>默认模型</div>
          <button
            onClick={onPickModels}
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
                    onClick={() => onUpdate({ defaultModels: station.defaultModels!.filter(x => x !== m) })}
                    style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, fontSize: 11, opacity: .7 }}
                  >✕</button>
                </span>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

/* ── 公共组件 ─────────────────────────────────────────────── */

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
