'use client'

import { useEffect, useRef, useState } from 'react'
import type { ModelInfo, Message } from '@model-arena/core'
import { IconStop, IconRefresh, IconMore, IconChevron, IconCopy } from '@/components/ui/Icons'

interface Pane {
  id: string
  modelId: string
  messages: Message[]
  streamingText: string | undefined
  status: 'idle' | 'streaming' | 'error'
  error?: string
}

interface Props {
  pane: Pane
  model: ModelInfo
  availableModels: ModelInfo[]
  onChangeModel: (modelId: string) => void
  onStop: () => void
  onRetry: () => void
}

export default function ModelPane({ pane, model, availableModels, onChangeModel, onStop, onRetry }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight
    }
  }, [pane.messages.length, pane.streamingText])

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest('[data-pane-menu]')) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const hasContent = pane.messages.length > 0 || pane.streamingText !== undefined

  // 按厂商分组展示下拉
  const grouped = availableModels.reduce<Record<string, ModelInfo[]>>((acc, m) => {
    ;(acc[m.vendor] ??= []).push(m)
    return acc
  }, {})

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100%',
      background: 'linear-gradient(180deg, var(--pane-grad-1), var(--pane-grad-2))',
      border: '1px solid var(--line-2)',
      borderRadius: 'var(--radius-pane)',
      boxShadow: 'var(--shadow-soft)',
      overflow: 'hidden', position: 'relative',
    }}>
      {/* 面板头 */}
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 14px', gap: 8,
        borderBottom: '1px solid var(--hairline)',
        background: 'rgba(255,255,255,.6)', backdropFilter: 'blur(6px)',
      }}>
        <button data-pane-menu onClick={() => setMenuOpen(o => !o)} style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          padding: '4px 10px 4px 4px', borderRadius: 999,
          border: '1px solid transparent', background: 'transparent',
          color: 'var(--ink)', fontWeight: 600, fontSize: 13.5,
        }}>
          <ModelBadge model={model} status={pane.status} />
          <span>{model.name}</span>
          <IconChevron style={{ color: 'var(--muted)' }} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {pane.status === 'streaming' && (
            <button onClick={onStop} title="停止生成" style={iconBtnStyle}>
              <IconStop />
            </button>
          )}
          <button onClick={onRetry} disabled={pane.status === 'streaming'} title="重试" style={iconBtnStyle}>
            <IconRefresh />
          </button>
          <button title="更多" style={iconBtnStyle}>
            <IconMore />
          </button>
        </div>

        {/* 模型选择下拉 */}
        {menuOpen && (
          <div data-pane-menu style={{
            position: 'absolute', top: 52, left: 10, zIndex: 30,
            width: 300, padding: 6, background: '#fff',
            border: '1px solid var(--line-2)', borderRadius: 14,
            boxShadow: '0 30px 60px -20px rgba(15,22,38,.25), 0 6px 16px -6px rgba(15,22,38,.12)',
            maxHeight: 380, overflowY: 'auto',
          }}>
            {Object.entries(grouped).map(([vendor, models]) => (
              <div key={vendor}>
                <div style={{ padding: '6px 10px 3px', fontSize: 11, fontWeight: 600, color: 'var(--muted-2)', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {vendor}
                </div>
                {models.map(m => {
                  const unavailable = m.available === false
                  return (
                    <div key={m.id}
                      onClick={() => { if (!unavailable) { onChangeModel(m.id); setMenuOpen(false) } }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '8px 8px', borderRadius: 10,
                        cursor: unavailable ? 'not-allowed' : 'pointer',
                        opacity: unavailable ? 0.45 : 1,
                        background: m.id === pane.modelId ? 'var(--accent-soft)' : 'transparent',
                      }}>
                      <ModelBadge model={m} size={26} />
                      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2, flex: 1 }}>
                        <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>{m.name}</span>
                        <span style={{ fontSize: 11.5, color: unavailable ? '#e07a00' : 'var(--muted)' }}>
                          {unavailable ? '需配置 Key' : m.tag}
                        </span>
                      </div>
                      <span style={{ fontSize: 10.5, padding: '2px 6px', borderRadius: 999, background: '#f0f2f7', color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                        {m.ctx}
                      </span>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        )}
      </header>

      {/* 消息体 */}
      <div ref={bodyRef} style={{
        flex: 1, overflowY: 'auto', padding: '18px 18px 14px',
        display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0,
      }}>
        {!hasContent && (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            color: 'var(--muted-2)', gap: 10, padding: 24, textAlign: 'center',
          }}>
            <ModelBadge model={model} size={40} fontSize={16} />
            <div style={{ fontSize: 13, lineHeight: 1.6, maxWidth: 240 }}>
              <strong style={{ color: 'var(--ink-2)' }}>{model.name}</strong> 就绪 · {model.tag}
              <div style={{ marginTop: 6, fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                ctx {model.ctx} · {model.vendor}
              </div>
            </div>
          </div>
        )}

        {pane.messages.map((m, i) =>
          m.role === 'user'
            ? <UserMsg key={i} text={m.content} />
            : <AssistantMsg key={i} text={m.content} streaming={false} model={model} />
        )}

        {pane.streamingText !== undefined && (
          <AssistantMsg text={pane.streamingText} streaming={pane.status === 'streaming'} model={model} />
        )}

        {pane.error && (
          <div style={{
            padding: '10px 14px', borderRadius: 10,
            background: '#fff5f5', border: '1px solid #fecdd3',
            color: '#be123c', fontSize: 12.5,
          }}>
            {pane.error}
          </div>
        )}
      </div>
    </div>
  )
}

function ModelBadge({ model, status, size = 28, fontSize = 12 }: {
  model: ModelInfo; status?: string; size?: number; fontSize?: number
}) {
  return (
    <span style={{
      width: size, height: size, borderRadius: '50%',
      background: model.color, color: '#fff',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 800, fontSize, position: 'relative',
      boxShadow: '0 0 0 2px #fff', flexShrink: 0,
    }}>
      {model.glyph}
      {status !== undefined && (
        <span style={{
          position: 'absolute', right: -1, bottom: -1, width: 10, height: 10, borderRadius: '50%',
          background: status === 'streaming' ? '#ffba00' : '#1faa6b',
          border: '2px solid #fff',
        }} />
      )}
    </span>
  )
}

function UserMsg({ text }: { text: string }) {
  return (
    <div style={{
      alignSelf: 'flex-end', maxWidth: '88%',
      padding: '10px 14px', borderRadius: '14px 14px 4px 14px',
      background: 'var(--accent)', color: '#fff',
      fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
      boxShadow: '0 6px 14px -8px rgba(47,91,255,.55)',
    }}>
      {text}
    </div>
  )
}

function AssistantMsg({ text, streaming, model }: { text: string; streaming: boolean; model: ModelInfo }) {
  const copyText = () => navigator.clipboard.writeText(text)
  return (
    <div>
      <div style={{
        alignSelf: 'flex-start', maxWidth: '94%',
        color: 'var(--ink-2)', fontSize: 13.5, lineHeight: 1.65,
        whiteSpace: 'pre-wrap', wordBreak: 'break-word',
      }}>
        {text}
        {streaming && (
          <span style={{
            display: 'inline-block', width: 7, height: 14, marginLeft: 2,
            background: 'var(--ink)', verticalAlign: '-3px',
            animation: 'mar-blink 1s steps(2) infinite',
          }} />
        )}
      </div>
      {!streaming && text && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8, color: 'var(--muted-2)', fontSize: 11.5 }}>
          <button onClick={copyText} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--muted-2)', display: 'flex', alignItems: 'center', gap: 4 }}>
            <IconCopy /> 复制
          </button>
          <span>·</span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>{model.ctx}</span>
          <span>·</span>
          <span>{model.tag}</span>
        </div>
      )}
    </div>
  )
}

const iconBtnStyle: React.CSSProperties = {
  width: 28, height: 28, borderRadius: 8, border: 'none', background: 'transparent',
  color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
}
