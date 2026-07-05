import React, { useState, useEffect, useRef } from 'react'
import { useArenaStore } from '@model-arena/core'
import type { ProviderName, RelayStationConfig } from '@model-arena/core'
import { initChromeStorage, saveToChromeStorage } from '../../chromeStorage'
import icon24 from '../../../public/icons/icon-24.svg'
import iconAdd from '../../../public/icons/添加.svg'
import { Tooltip } from '@model-arena/shared-ui'

const MAX_STATIONS = 3

const RELAY_MODEL_TREE: { vendor: string; label: string; color: string; models: string[] }[] = [
  { vendor: 'openai',    label: 'OpenAI',   color: '#0f1626', models: ['gpt-5.2','gpt-5.3-codex','gpt-5.3-codex-spark','gpt-5.4','gpt-5.4-mini','gpt-5.5'] },
  { vendor: 'gemini',   label: 'Gemini',   color: '#1a73e8', models: ['gemini-2.5-flash','gemini-2.5-flash-thinking','gemini-2.5-pro','gemini-3-flash-preview','gemini-3-pro-preview','gemini-3.1-pro-preview'] },
  { vendor: 'claude',   label: 'Claude',   color: '#c85c1a', models: ['claude-haiku-4-5-20251001','claude-opus-4-6','claude-opus-4-7','claude-sonnet-4-6'] },
  { vendor: 'deepseek', label: 'DeepSeek', color: '#2b5ce6', models: ['deepseek-v3.2','deepseek-v4-flash','deepseek-v4-pro'] },
  { vendor: 'glm',      label: 'GLM',      color: '#0062cc', models: ['glm-5','glm-5-turbo','glm-5.1'] },
  { vendor: 'kimi',     label: 'Kimi',     color: '#7c3aed', models: ['kimi-k2.5','kimi-k2.6'] },
  { vendor: 'minimax',  label: 'MiniMax',  color: '#059669', models: ['minimax-m2.5','minimax-m2.7'] },
]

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

function ModelTreePicker({
  selected, onConfirm, onClose,
}: {
  selected: string[]
  onConfirm: (models: string[]) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState<string[]>(selected)
  const [expanded, setExpanded] = useState<string[]>(RELAY_MODEL_TREE.map(g => g.vendor))

  const toggle = (modelId: string) => {
    setDraft(prev => prev.includes(modelId) ? prev.filter(m => m !== modelId) : [...prev, modelId])
  }
  const toggleVendor = (vendor: string) => {
    setExpanded(prev => prev.includes(vendor) ? prev.filter(v => v !== vendor) : [...prev, vendor])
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
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>已选 {draft.length} 个</span>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 0' }}>
          {RELAY_MODEL_TREE.map(group => (
            <div key={group.vendor}>
              <div onClick={() => toggleVendor(group.vendor)} style={{
                display: 'flex', alignItems: 'center', gap: 8,
                padding: '7px 18px', cursor: 'pointer', userSelect: 'none',
              }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: group.color, flexShrink: 0 }} />
                <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink)', flex: 1 }}>{group.label}</span>
                <span style={{ fontSize: 11, color: 'var(--muted)', display: 'inline-block', transform: expanded.includes(group.vendor) ? 'rotate(90deg)' : 'none', transition: 'transform .15s' }}>▶</span>
              </div>
              {expanded.includes(group.vendor) && group.models.map(modelId => {
                const isSelected = draft.includes(modelId)
                return (
                  <div key={modelId} onClick={() => toggle(modelId)} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '6px 18px 6px 34px', cursor: 'pointer',
                    background: isSelected ? 'rgba(47,91,255,.06)' : 'transparent',
                    transition: 'background .1s',
                  }}>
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

export default function OptionsApp() {
  const { settings, updateSettings, refreshModels } = useArenaStore()

  const [stations, setStations] = useState<RelayStationConfig[]>([{}])
  const [relayVendorKeys, setRelayVendorKeys] = useState<Partial<Record<ProviderName, string>>>({})
  const [pickerIdx, setPickerIdx] = useState<number | null>(null)
  const [addLimitHint, setAddLimitHint] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const initialized = useRef(false)

  useEffect(() => { initChromeStorage() }, [])

  useEffect(() => {
    const hasRealSettings = !!(
      settings.relayBaseUrl ||
      settings.relayApiKey ||
      Object.values(settings.relayVendorKeys ?? {}).some(k => !!k)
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

    const maskedVendor: Partial<Record<ProviderName, string>> = {}
    for (const [k, v] of Object.entries(settings.relayVendorKeys ?? {})) {
      maskedVendor[k as ProviderName] = v ? '••••••••' + v.slice(-4) : ''
    }
    setRelayVendorKeys(maskedVendor)
  }, [settings])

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

  const handleSave = async () => {
    const currentSettings = useArenaStore.getState().settings

    // 每个渠道的 Base URL 和 API Key 都不能为空，且 Base URL 必须是合法网址
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i]
      const channelName = `渠道${i + 1}`

      const baseUrl = (s.baseUrl ?? '').trim()
      if (!baseUrl) {
        setSaveError(`「${channelName}」的 Base URL 不能为空`)
        return
      }
      if (!isValidHttpUrl(baseUrl)) {
        setSaveError(`「${channelName}」的 Base URL 格式不正确，应为类似 https://console.cloudrouter.online/v1 的网址`)
        return
      }

      const apiKeyInput = (s.apiKey ?? '').trim()
      const prevKey = currentSettings.relayStations?.[i]?.apiKey ?? currentSettings.relayApiKey ?? ''
      const isMasked = apiKeyInput.startsWith('••••')
      const hasKey = isMasked ? !!prevKey : apiKeyInput.length > 0
      if (!hasKey) {
        setSaveError(`「${channelName}」的 API Key 不能为空`)
        return
      }

      if (!s.defaultModels || s.defaultModels.length === 0) {
        setSaveError(`「${channelName}」至少需要选择一个模型`)
        return
      }
    }

    const newRelayVendorKeys: Partial<Record<ProviderName, string>> = { ...currentSettings.relayVendorKeys }
    for (const [k, v] of Object.entries(relayVendorKeys)) {
      const prov = k as ProviderName
      if (v && !v.startsWith('••••')) newRelayVendorKeys[prov] = v.trim()
      else if (!v) delete newRelayVendorKeys[prov]
    }

    const savedStations: RelayStationConfig[] = stations.map((s, idx) => {
      const prev = currentSettings.relayStations?.[idx]
      const apiKey = s.apiKey && !s.apiKey.startsWith('••••')
        ? s.apiKey.trim()
        : (s.apiKey ? (prev?.apiKey ?? currentSettings.relayApiKey) : undefined)
      return { baseUrl: s.baseUrl?.trim() || undefined, apiKey, defaultModels: s.defaultModels }
    })

    const primary = savedStations[0] ?? {}

    const newSettings = {
      ...currentSettings,
      relayBaseUrl: primary.baseUrl,
      relayApiKey: primary.apiKey,
      relayDefaultModels: primary.defaultModels,
      relayKeyMode: Object.values(newRelayVendorKeys).some(v => !!v) ? 'per-vendor' as const : 'single' as const,
      relayVendorKeys: newRelayVendorKeys,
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

  function isValidHttpUrl(url: string): boolean {
    try {
      const u = new URL(url)
      return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname
    } catch {
      return false
    }
  }

  const sectionStyle: React.CSSProperties = {
    background: '#fff', border: '1px solid var(--line-2)', borderRadius: 14,
    padding: '16px 14px', boxShadow: 'var(--shadow-soft)', display: 'flex', flexDirection: 'column', gap: 14,
  }

  return (
    <>
      {pickerIdx !== null && (
        <ModelTreePicker
          selected={stations[pickerIdx]?.defaultModels ?? []}
          onConfirm={models => updateStation(pickerIdx, { defaultModels: models })}
          onClose={() => setPickerIdx(null)}
        />
      )}

      <div style={{ minHeight: '100vh', background: 'var(--bg)', fontFamily: 'var(--font-sans)' }}>
        <div style={{ maxWidth: 1000, margin: '0 auto', padding: '28px 24px 64px' }}>

          {/* 品牌头 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img src={icon24} alt="ModelArena" style={{ width: 28, height: 28, flexShrink: 0 }} />
              <span style={{ fontWeight: 800, fontSize: 18, color: 'var(--ink)' }}>ModelArena 设置</span>
            </div>
            <button onClick={handleSave} className="save-btn" style={{
              padding: '9px 22px', borderRadius: 10, border: 'none',
              background: saved ? '#16a34a' : 'var(--accent)',
              color: '#fff', fontSize: 13, fontWeight: 600,
              cursor: 'pointer', transition: 'background .2s',
            }}>
              {saved ? '已保存 ✓' : '保存配置'}
            </button>
          </div>

          {saveError && (
            <div style={{
              marginBottom: 18, padding: '10px 14px',
              borderRadius: 9, background: '#fef2f2', border: '1px solid #fecaca',
              color: '#b91c1c', fontSize: 12.5, lineHeight: 1.5,
              display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10,
            }}>
              <span>⚠ {saveError}</span>
              <button onClick={() => setSaveError(null)} style={{
                border: 'none', background: 'transparent', color: '#b91c1c',
                cursor: 'pointer', fontSize: 14, lineHeight: 1, flexShrink: 0,
              }}>×</button>
            </div>
          )}

          <div style={{ display: 'flex', gap: 18, alignItems: 'flex-start' }}>

            {/* ── 左列：统一 Key ── */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ width: 3, height: 16, borderRadius: 2, background: '#0891b2', flexShrink: 0 }} />
                  <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>统一 Key</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {addLimitHint && (
                    <span style={{ fontSize: 11, color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 6, padding: '2px 8px' }}>
                      目前只支持 {MAX_STATIONS} 个中转站
                    </span>
                  )}
                  <Tooltip label="添加中转站" placement="left" disabled={stations.length >= MAX_STATIONS}>
                    <button onClick={addStation} aria-label="添加中转站" style={{
                      border: 'none', background: 'transparent', cursor: 'pointer', padding: 2,
                      display: 'flex', alignItems: 'center',
                      opacity: stations.length >= MAX_STATIONS ? 0.35 : 1,
                    }}>
                      <img src={iconAdd} alt="添加" style={{ width: 18, height: 18 }} />
                    </button>
                  </Tooltip>
                </div>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.5 }}>一个 Key 路由所有模型，适合大多数中转站。</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {stations.map((station, idx) => (
                  <div key={idx} style={{ ...sectionStyle, position: 'relative' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: '#0891b2' }}>中转站 {idx + 1}</span>
                      {stations.length > 1 && (
                        <Tooltip label="删除此中转站" placement="left">
                          <button onClick={() => removeStation(idx)} aria-label="删除此中转站" style={{
                            border: 'none', background: 'transparent', color: 'var(--muted-2)',
                            cursor: 'pointer', fontSize: 13, padding: '0 2px', lineHeight: 1,
                          }}>✕</button>
                        </Tooltip>
                      )}
                    </div>

                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 5 }}>Base URL</div>
                      <input type="text" value={station.baseUrl ?? ''} onChange={e => updateStation(idx, { baseUrl: e.target.value })}
                        placeholder="https://console.cloudrouter.online/v1"
                        style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: '1px solid rgba(8,145,178,.35)', background: 'rgba(236,254,255,.3)', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink)', outline: 'none' }}
                      />
                    </div>

                    <KeyInput label="API Key" placeholder="sk-..." value={station.apiKey ?? ''}
                      onChange={v => updateStation(idx, { apiKey: v })} docsUrl="https://console.cloudrouter.online/" docsLabel="获取" />

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>默认模型</div>
                        <button onClick={() => setPickerIdx(idx)} style={{
                          padding: '4px 12px', borderRadius: 7, fontSize: 12,
                          border: '1px solid rgba(8,145,178,.35)', background: 'rgba(236,254,255,.4)',
                          color: '#0891b2', cursor: 'pointer', fontWeight: 600,
                        }}>选择模型 →</button>
                      </div>
                      {!station.defaultModels?.length ? (
                        <div style={{ fontSize: 11.5, color: 'var(--muted)', fontStyle: 'italic' }}>未选择，将作为兜底站点处理未匹配模型</div>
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
                                <button onClick={() => updateStation(idx, { defaultModels: station.defaultModels!.filter(x => x !== m) })}
                                  style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0, fontSize: 11, opacity: .7 }}>✕</button>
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5 }}>
                <span style={{ width: 3, height: 16, borderRadius: 2, background: '#6366f1', flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>按厂商独立 Key</span>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 11.5, color: 'var(--muted)', lineHeight: 1.5 }}>每个厂商使用单独的 Key，优先级高于统一 Key。配置了哪个厂商的 Key，该厂商模型即可用。</p>
              <div style={sectionStyle}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', marginBottom: 5 }}>Base URL（共用）</div>
                  <input type="text" value={stations[0]?.baseUrl ?? ''} onChange={e => updateStation(0, { baseUrl: e.target.value })}
                    placeholder="https://console.cloudrouter.online/v1"
                    style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: '1px solid rgba(99,102,241,.3)', background: 'rgba(238,242,255,.3)', fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink)', outline: 'none' }}
                  />
                </div>
                {PROVIDERS.map(p => (
                  <KeyInput key={p.key} label={p.label} placeholder={p.placeholder}
                    value={relayVendorKeys[p.key] ?? ''} onChange={v => setRelayVendorKeys(prev => ({ ...prev, [p.key]: v }))}
                    docsUrl={p.docsUrl} docsLabel="获取 Key" />
                ))}
              </div>
            </div>

          </div>

          {/* 隐私政策页脚 */}
          <div style={{
            marginTop: 32, paddingTop: 18,
            borderTop: '1px solid var(--line)',
            fontSize: 12, color: 'var(--muted)', lineHeight: 1.6,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap',
          }}>
            <span>API Key 与对话记录仅保存在本机浏览器中，不会上传至我们的服务器。</span>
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
    </>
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
          {labelColor && <span style={{ width: 7, height: 7, borderRadius: '50%', background: labelColor, flexShrink: 0 }} />}
          {label}
        </label>
        <a href={docsUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: 'var(--accent)', textDecoration: 'none' }}>{docsLabel} →</a>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', border: `1px solid ${accent ? 'rgba(99,102,241,.35)' : 'var(--line-2)'}`, borderRadius: 9, overflow: 'hidden', background: accent ? 'rgba(238,242,255,.3)' : '#fff' }}>
        <input type={show ? 'text' : 'password'} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
          style={{ flex: 1, border: 'none', outline: 'none', padding: '8px 10px', fontFamily: 'var(--font-mono)', fontSize: 12, background: 'transparent', color: 'var(--ink)' }}
        />
        <button onClick={() => setShow(s => !s)} style={{ border: 'none', background: 'transparent', padding: '0 8px', color: 'var(--muted)', cursor: 'pointer', fontSize: 11 }}>{show ? '隐藏' : '显示'}</button>
        {value && <button onClick={() => onChange('')} style={{ border: 'none', background: 'transparent', padding: '0 7px', color: 'var(--muted-2)', cursor: 'pointer', fontSize: 11 }}>✕</button>}
      </div>
    </div>
  )
}
