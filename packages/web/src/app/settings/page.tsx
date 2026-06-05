'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useArenaStore } from '@model-arena/core'
import type { RelayStationConfig } from '@model-arena/core'
import { IconKey, IconPlus } from '@/components/ui/Icons'

const MAX_STATIONS = 8

const WEB_MODELS_META: { key: string; label: string; loginUrl: string }[] = [
  { key: 'chatgpt',  label: 'ChatGPT (Web)',  loginUrl: 'https://chatgpt.com' },
  { key: 'claude',   label: 'Claude (Web)',   loginUrl: 'https://claude.ai' },
  { key: 'deepseek', label: 'DeepSeek (Web)', loginUrl: 'https://chat.deepseek.com' },
  { key: 'kimi',     label: 'Kimi (Web)',     loginUrl: 'https://kimi.moonshot.cn' },
  { key: 'qwen',     label: '通义千问 (Web)', loginUrl: 'https://tongyi.aliyun.com/qianwen' },
]

const RELAY_MODEL_TREE: { vendor: string; label: string; color: string; models: string[] }[] = [
  { vendor: 'openai',    label: 'OpenAI',   color: '#0f1626', models: ['gpt-5.5','gpt-5.4','gpt-5.4-mini','gpt-5.3-codex','gpt-5.3-codex-spark','gpt-5.2'] },
  { vendor: 'gemini',   label: 'Gemini',   color: '#1a73e8', models: ['gemini-2.5-flash','gemini-2.5-flash-thinking','gemini-2.5-pro','gemini-3-flash-preview','gemini-3-pro-preview','gemini-3.1-pro-preview'] },
  { vendor: 'claude',   label: 'Claude',   color: '#c85c1a', models: ['claude-haiku-4-5-20251001','claude-opus-4-6','claude-opus-4-7','claude-sonnet-4-6'] },
  { vendor: 'deepseek', label: 'DeepSeek', color: '#2b5ce6', models: ['deepseek-v3.2','deepseek-v4-flash','deepseek-v4-pro'] },
  { vendor: 'glm',      label: 'GLM',      color: '#0062cc', models: ['glm-5','glm-5-turbo','glm-5.1'] },
  { vendor: 'kimi',     label: 'Kimi',     color: '#7c3aed', models: ['kimi-k2.5','kimi-k2.6'] },
  { vendor: 'minimax',  label: 'MiniMax',  color: '#059669', models: ['minimax-m2.5','minimax-m2.7'] },
]

export default function SettingsPage() {
  const { settings, updateSettings, refreshModels } = useArenaStore()

  const [stations, setStations] = useState<RelayStationConfig[]>([{}])
  const [webCookies, setWebCookies] = useState<Partial<Record<string, string>>>({})
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const initialized = useRef(false)

  useEffect(() => {
    const hasRealSettings = !!(
      settings.relayBaseUrl ||
      settings.relayApiKey ||
      (settings.relayStations && settings.relayStations.length > 0) ||
      Object.values(settings.webCookies ?? {}).some(v => !!v)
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
    setWebCookies({ ...settings.webCookies })
  }, [settings])

  const handleSave = () => {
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

    const currentSettings = useArenaStore.getState().settings

    const savedStations: RelayStationConfig[] = stations.map((s, idx) => {
      const prev = currentSettings.relayStations?.[idx]
      const apiKey = s.apiKey && !s.apiKey.startsWith('••••')
        ? s.apiKey.trim()
        : (s.apiKey ? (prev?.apiKey ?? currentSettings.relayApiKey) : undefined)
      return { name: s.name, baseUrl: s.baseUrl?.trim() || undefined, apiKey, defaultModels: s.defaultModels }
    })

    const primary = savedStations[0] ?? {}

    const newWebCookies: Partial<Record<string, string>> = {}
    for (const [k, v] of Object.entries(webCookies)) {
      if (v?.trim()) newWebCookies[k] = v.trim()
    }

    updateSettings({
      relayBaseUrl: primary.baseUrl,
      relayApiKey: primary.apiKey,
      relayDefaultModels: primary.defaultModels,
      relayKeyMode: 'single',
      keyMode: 'relay',
      relayStations: savedStations,
      webCookies: newWebCookies,
    })
    refreshModels()
    setSaveError(null)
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
          <Link href="/" className="sidebar-btn" style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '6px 12px', borderRadius: 8,
            border: '1px solid var(--line-2)', background: '#fff',
            color: 'var(--muted)', fontSize: 12.5, fontWeight: 500,
            cursor: 'pointer', transition: 'all .15s',
            textDecoration: 'none',
          }}>← 返回</Link>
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
        <div style={{
          margin: '0 24px', marginTop: 12, padding: '10px 14px',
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
      )}

      {/* 内容区 */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px 48px' }}>
        <div style={{ maxWidth: 780, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
          <RelayPanel stations={stations} setStations={setStations} />
          <WebCookiesPanel cookies={webCookies} setCookies={setWebCookies} />

          {/* 隐私政策页脚 */}
          <div style={{
            marginTop: 4, paddingTop: 18,
            borderTop: '1px solid var(--line)',
            fontSize: 12, color: 'var(--muted)', lineHeight: 1.6,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap',
          }}>
            <span>API Key、Cookie 与对话记录仅保存在本机浏览器中，不会上传至我们的服务器。</span>
            <span style={{ display: 'inline-flex', gap: 8 }}>
              <a href="https://github.com/Clouditera/ModelArena/blob/main/PRIVACY.md"
                target="_blank" rel="noopener noreferrer"
                style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
                隐私政策
              </a>
              <span style={{ color: 'var(--line-2)' }}>·</span>
              <a href="https://github.com/Clouditera/ModelArena/blob/main/PRIVACY.en.md"
                target="_blank" rel="noopener noreferrer"
                style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 600 }}>
                Privacy Policy
              </a>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── 三方中转渠道面板 ──────────────────────────────────────── */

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
        <div style={{
          padding: '16px 18px 14px', borderBottom: '1px solid var(--line)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0,
        }}>
          <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--ink)' }}>选择默认模型</span>
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            已选 {draft.length} 个
          </span>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 0' }}>
          {RELAY_MODEL_TREE.map(group => (
            <div key={group.vendor}>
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
            <button
              onClick={addStation}
              title="添加渠道"
              style={{
                border: 'none', background: 'transparent',
                cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center',
                color: '#0891b2',
                opacity: stations.length >= MAX_STATIONS ? 0.35 : 1,
              }}
            >
              <IconPlus size={18} />
            </button>
          </div>
        </div>
        <p style={descStyle}>单个模型在所有渠道中只能配置一次，请勿重复配置。</p>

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
  const inputRef = useRef<HTMLInputElement>(null)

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
          <span
            onClick={startEdit}
            title="点击重命名"
            style={{
              fontSize: 12, fontWeight: 700, color: '#0891b2',
              cursor: 'text', display: 'flex', alignItems: 'center', gap: 5,
            }}
          >
            {station.name || defaultName}
            <span style={{ fontSize: 10, opacity: 0.5, fontWeight: 400 }}>✎</span>
          </span>
        )}
        {canDelete && (
          <button
            onClick={onRemove}
            title="删除此渠道"
            style={{
              border: 'none', background: 'transparent',
              color: 'var(--muted-2)', cursor: 'pointer',
              fontSize: 13, padding: '0 2px', lineHeight: 1,
            }}
          >✕</button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 5 }}>Base URL</div>
          <input
            type="text"
            value={station.baseUrl ?? ''}
            onChange={e => onUpdate({ baseUrl: e.target.value })}
            placeholder="https://api.apiyi.com/v1"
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
            docsUrl="https://api.apiyi.com/"
            docsLabel="获取"
          />
        </div>
      </div>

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

/* ── Web 直连 Cookie 面板 ─────────────────────────────────── */

function WebCookiesPanel({
  cookies, setCookies,
}: {
  cookies: Partial<Record<string, string>>
  setCookies: React.Dispatch<React.SetStateAction<Partial<Record<string, string>>>>
}) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <span style={{ width: 3, height: 16, borderRadius: 2, background: '#16a34a', flexShrink: 0 }} />
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>Web 直连（免 API Key）</span>
          <span style={{
            padding: '1px 7px', borderRadius: 999, fontSize: 10.5, fontWeight: 700,
            background: '#dcfce7', color: '#166534',
          }}>免费</span>
        </div>
      </div>
      <p style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 12, lineHeight: 1.5 }}>
        无需 API Key，直接使用各大模型的 Web 端。需先在浏览器登录对应网站，然后通过开发者工具获取 Cookie 填入下方。Cookie 仅存储在本地浏览器，不会上传到服务器。
      </p>

      <div style={{
        marginBottom: 12, padding: '10px 14px',
        borderRadius: 9, background: '#fffbeb', border: '1px solid #fde68a',
        fontSize: 12, color: '#92400e', lineHeight: 1.6,
      }}>
        <strong>如何获取 Cookie：</strong>在浏览器中登录目标网站 → 按 F12 打开开发者工具 → 进入「应用程序 / Application」→「Cookie」→ 选择对应域名 → 复制所有 Cookie（可用 EditThisCookie 等扩展一键复制）。
      </div>

      <div style={{
        background: '#fff', border: '1px solid var(--line-2)', borderRadius: 14,
        padding: '16px 14px', boxShadow: 'var(--shadow-soft)',
        display: 'flex', flexDirection: 'column', gap: 14,
      }}>
        {WEB_MODELS_META.map(m => (
          <KeyInput
            key={m.key}
            label={m.label}
            placeholder={`在 ${m.loginUrl} 登录后粘贴 Cookie...`}
            value={cookies[m.key] ?? ''}
            onChange={v => setCookies(prev => ({ ...prev, [m.key]: v }))}
            docsUrl={m.loginUrl}
            docsLabel="前往登录"
            isTextarea
          />
        ))}
      </div>
    </div>
  )
}

/* ── 公共组件 ─────────────────────────────────────────────── */

function KeyInput({ label, labelColor, placeholder, value, onChange, docsUrl, docsLabel, accent, isTextarea }: {
  label: string; labelColor?: string; placeholder: string; value: string;
  onChange: (v: string) => void; docsUrl: string; docsLabel: string; accent?: boolean; isTextarea?: boolean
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
        display: 'flex', alignItems: isTextarea ? 'flex-start' : 'center',
        border: `1px solid ${accent ? 'rgba(99,102,241,.35)' : 'var(--line-2)'}`,
        borderRadius: 9, overflow: 'hidden',
        background: accent ? 'rgba(238,242,255,.3)' : '#fff',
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
              flex: 1, border: 'none', outline: 'none', padding: '8px 10px',
              fontFamily: 'var(--font-mono)', fontSize: 12,
              background: 'transparent', color: 'var(--ink)',
            }}
          />
        )}
        {!isTextarea && (
          <button onClick={() => setShow(s => !s)} style={{
            border: 'none', background: 'transparent', padding: '0 8px',
            color: 'var(--muted)', cursor: 'pointer', fontSize: 11,
          }}>
            {show ? '隐藏' : '显示'}
          </button>
        )}
        {value && (
          <button onClick={() => onChange('')} style={{
            border: 'none', background: 'transparent', padding: isTextarea ? '8px 10px' : '0 7px',
            color: 'var(--muted-2)', cursor: 'pointer', fontSize: 11, alignSelf: isTextarea ? 'flex-start' : 'auto',
          }}>✕</button>
        )}
      </div>
    </div>
  )
}
