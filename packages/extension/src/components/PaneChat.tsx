import React, { useEffect, useLayoutEffect, useRef, useState, KeyboardEvent } from 'react'
import ReactDOM from 'react-dom'
import type { ModelInfo, Message } from '@model-arena/core'
import { IconStop, IconRefresh, IconChevron, IconCopy, IconCheck } from './Icons'
import Tooltip from './Tooltip'
import MarkdownContent from './MarkdownContent'
import iconChatGPT from '../../public/icons/chatGPT.svg'
import iconClaude from '../../public/icons/Claude.svg'
import iconGemini from '../../public/icons/Gemini.svg'
import iconDeepSeek from '../../public/icons/deepseek.svg'
import iconKIMI from '../../public/icons/KIMI.svg'
import iconQwen from '../../public/icons/千问.svg'
import iconGLM from '../../public/icons/智谱GLM.svg'
import iconMiniMax from '../../public/icons/MiniMax.svg'
import iconXiaoMiMiMo from '../../public/icons/xiaomimimo.svg'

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
  configured?: boolean
  onChangeModel: (modelId: string) => void
  onStop: () => void
  onRetry: () => void
  onSendToPane?: (text: string) => void
}

export default function PaneChat({ pane, model, availableModels, configured, onChangeModel, onStop, onRetry, onSendToPane }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 })
  const [hover, setHover] = useState(false)
  const [composerOpen, setComposerOpen] = useState(false)
  const [copiedAll, setCopiedAll] = useState(false)
  const copiedAllTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  // 用户是否"粘在底部"：粘底才自动跟随流式内容；一旦手动往上滚就停止跟随，回到底部则恢复
  const stickToBottomRef = useRef(true)
  const prevMsgLenRef = useRef(pane.messages.length)

  const SCROLL_STICK_THRESHOLD = 24

  const handleBodyScroll = () => {
    const el = bodyRef.current
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    stickToBottomRef.current = distance < SCROLL_STICK_THRESHOLD
  }

  useLayoutEffect(() => {
    const el = bodyRef.current
    if (!el) return
    const prevLen = prevMsgLenRef.current
    const currLen = pane.messages.length
    const delta = currLen - prevLen
    prevMsgLenRef.current = currLen

    // 长度跳变（切换会话/清空/加载历史）：无条件回到底部并恢复粘底
    if (delta < 0 || delta > 1) {
      stickToBottomRef.current = true
      el.scrollTop = el.scrollHeight
      return
    }
    // 正常追加（+0 流式片段 / +1 push 消息）时只在粘底状态下才跟随
    if (stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight
    }
  }, [pane.messages.length, pane.streamingText])

  useEffect(() => () => { if (copiedAllTimer.current) clearTimeout(copiedAllTimer.current) }, [])

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (!(e.target as Element).closest('[data-pane-menu]')) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const openMenu = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect()
      setMenuPos({ top: rect.bottom + 4, left: rect.left })
    }
    setMenuOpen(o => !o)
  }

  const isWebOnly = availableModels.length > 0 && availableModels.every(m => m.provider === 'web')
  const grouped = isWebOnly
    ? { 'Web 直连': availableModels }
    : availableModels.reduce<Record<string, ModelInfo[]>>((acc, m) => {
        ;(acc[m.vendor] ??= []).push(m)
        return acc
      }, {})

  const hasContent = pane.messages.length > 0 || pane.streamingText !== undefined

  const copyAll = async () => {
    // 拼接完整对话（含流式尚未定稿的内容），按角色分节
    const parts: string[] = []
    for (const m of pane.messages) {
      const label = m.role === 'user' ? '你' : model.name
      parts.push(`【${label}】\n${m.content}`)
    }
    if (pane.streamingText) {
      parts.push(`【${model.name}】\n${pane.streamingText}`)
    }
    const text = parts.join('\n\n----------\n\n')
    if (!text.trim()) return

    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.cssText = 'position:fixed;left:-9999px;top:0'
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy') } catch { /* ignore */ }
      document.body.removeChild(ta)
    }
    setCopiedAll(true)
    if (copiedAllTimer.current) clearTimeout(copiedAllTimer.current)
    copiedAllTimer.current = setTimeout(() => setCopiedAll(false), 1500)
  }

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', flexDirection: 'column', height: '100%',
        background: 'linear-gradient(180deg, var(--pane-grad-1), var(--pane-grad-2))',
        border: '1px solid var(--line-2)', borderRadius: 'var(--radius-pane)',
        boxShadow: 'var(--shadow-soft)', overflow: 'hidden', position: 'relative',
      }}>
      {/* 面板头 */}
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 10px', gap: 6,
        borderBottom: '1px solid var(--hairline)',
        background: 'rgba(255,255,255,.7)', backdropFilter: 'blur(6px)',
        flexShrink: 0,
      }}>
        <button ref={triggerRef} data-pane-menu onClick={openMenu} style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          padding: '3px 8px 3px 3px', borderRadius: 999,
          border: '1px solid transparent', background: 'transparent',
          color: 'var(--ink)', fontWeight: 600, fontSize: 12.5,
        }}>
          <ModelBadge model={model} status={model.id.startsWith('web:') ? undefined : pane.status} configured={configured} size={22} fontSize={10} />
          <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {model.name}
          </span>
          <IconChevron size={12} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <IconBtn onClick={copyAll} disabled={!hasContent} title="复制全部对话">
            {copiedAll ? <IconCheck size={13} /> : <IconCopy size={13} />}
          </IconBtn>
          {pane.status === 'streaming' && (
            <IconBtn onClick={onStop} title="停止"><IconStop size={13} /></IconBtn>
          )}
          <IconBtn onClick={onRetry} disabled={pane.status === 'streaming'} title="重试">
            <IconRefresh size={13} />
          </IconBtn>
        </div>

        {/* 模型选择下拉 - 通过 portal 渲染到 body，避免 stacking context 裁剪 */}
        {menuOpen && ReactDOM.createPortal(
          <div data-pane-menu style={{
            position: 'fixed', top: menuPos.top, left: menuPos.left, zIndex: 9999,
            width: 260, padding: 5, background: '#fff',
            border: '1px solid var(--line-2)', borderRadius: 12,
            boxShadow: '0 20px 40px -16px rgba(15,22,38,.22), 0 4px 12px -4px rgba(15,22,38,.1)',
            maxHeight: 400, overflowY: 'auto',
          }}>
            {Object.entries(grouped).filter(([vendor]) => vendor !== 'CloudRouter').map(([vendor, models]) => (
              <div key={vendor}>
                <div style={{
                  padding: '5px 8px 2px', fontSize: 10, fontWeight: 600,
                  color: 'var(--muted-2)', textTransform: 'uppercase', letterSpacing: 0.5,
                }}>
                  {vendor}
                </div>
                {models.map(m => {
                  const unavailable = m.available === false
                  return (
                    <div
                      key={m.id}
                      onClick={() => { if (!unavailable) { onChangeModel(m.id); setMenuOpen(false) } }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 8,
                        padding: '7px 8px', borderRadius: 8,
                        cursor: unavailable ? 'not-allowed' : 'pointer',
                        opacity: unavailable ? 0.45 : 1,
                        background: m.id === pane.modelId ? 'var(--accent-soft)' : 'transparent',
                      }}
                    >
                      <ModelBadge model={m} size={22} fontSize={10} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.name}
                        </div>
                        <div style={{ fontSize: 10.5, color: unavailable ? '#e57c00' : 'var(--muted)' }}>
                          {unavailable ? m.tag || '需配置 Key' : m.tag}
                        </div>
                      </div>
                      {m.ctx !== '?' && (
                        <Tooltip label="上下文窗口大小，单次对话最大 token 数量" placement="left" maxWidth={200}>
                          <span style={{ fontSize: 9.5, padding: '1px 5px', borderRadius: 999, background: '#f0f2f7', color: 'var(--muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                            {m.ctx}
                          </span>
                        </Tooltip>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
            {availableModels.length === 0 && (
              <div style={{ padding: '14px 10px', color: 'var(--muted)', fontSize: 12, textAlign: 'center' }}>
                加载中...
              </div>
            )}
          </div>,
          document.body
        )}
      </header>

      {/* 消息体 */}
      <div ref={bodyRef} onScroll={handleBodyScroll} style={{
        flex: 1, overflowY: 'auto', padding: '12px 12px 10px',
        display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0,
      }}>
        {!hasContent && (
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
            color: 'var(--muted-2)', gap: 8, padding: 16, textAlign: 'center',
          }}>
            <ModelBadge model={model} status={model.id.startsWith('web:') ? undefined : pane.status} configured={configured} size={36} fontSize={15} />
            <div style={{ fontSize: 12, lineHeight: 1.5, maxWidth: 200 }}>
              <strong style={{ color: 'var(--ink-2)' }}>{model.name}</strong>
            </div>
          </div>
        )}

        {pane.messages.map((m, i) =>
          m.role === 'user'
            ? <UserBubble key={i} text={m.content} />
            : <AssistantBubble key={i} text={m.content} streaming={false} model={model} />
        )}

        {pane.streamingText !== undefined && (
          <AssistantBubble text={pane.streamingText} streaming={pane.status === 'streaming'} model={model} />
        )}

        {pane.error && (() => {
          const isPending = pane.error === '待实现'
          return (
            <div style={{
              padding: '8px 12px', borderRadius: 8,
              background: isPending ? '#f5f5f5' : '#fff5f5',
              border: `1px solid ${isPending ? '#d1d5db' : '#fecdd3'}`,
              color: isPending ? '#6b7280' : '#be123c', fontSize: 11.5,
            }}>
              {isPending ? '待实现…' : pane.error}
            </div>
          )
        })()}
      </div>

      {/* 单独发送区：箭头 + 输入框 */}
      {onSendToPane && pane.status !== 'streaming' && (
        composerOpen
          ? (
            <PanePerComposer
              onSend={(t) => { onSendToPane(t); setComposerOpen(false) }}
              onClose={() => setComposerOpen(false)}
            />
          )
          : hover && (
            <Tooltip
              label="单独发送消息给该模型"
              placement="top"
              style={{
                position: 'absolute', left: '50%', bottom: 8, transform: 'translateX(-50%)',
                zIndex: 5,
              }}
            >
              <button
                onClick={() => setComposerOpen(true)}
                style={{
                  width: 60, height: 22, padding: 0,
                  background: 'rgba(255,255,255,.95)', border: '1px solid var(--line-2)',
                  borderRadius: 8, cursor: 'pointer', color: 'var(--muted)',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 4px 12px -6px rgba(15,22,38,.18)',
                  transition: 'background .15s, color .15s',
                }}
                onMouseEnter={e => { e.currentTarget.style.color = 'var(--ink-2)'; e.currentTarget.style.background = '#fff' }}
                onMouseLeave={e => { e.currentTarget.style.color = 'var(--muted)'; e.currentTarget.style.background = 'rgba(255,255,255,.95)' }}
              >
                <span style={{ display: 'inline-block', transform: 'rotate(180deg)' }}>
                  <IconChevron size={14} />
                </span>
              </button>
            </Tooltip>
          )
      )}
    </div>
  )
}

function PanePerComposer({ onSend, onClose }: { onSend: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)

  // 一行约 21px (fontSize 13.5 * lineHeight 1.55)；5 行 ≈ 105px
  const MAX_HEIGHT = 105

  const adjust = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, MAX_HEIGHT) + 'px'
  }

  useEffect(() => {
    ref.current?.focus()
  }, [])

  const submit = () => {
    const trimmed = text.trim()
    if (!trimmed) return
    onSend(trimmed)
    setText('')
    if (ref.current) ref.current.style.height = 'auto'
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <div style={{
      borderTop: '1px solid var(--hairline)',
      background: 'rgba(255,255,255,.7)', backdropFilter: 'blur(6px)',
      padding: '8px 10px', flexShrink: 0,
    }}>
      <textarea
        ref={ref}
        value={text}
        onChange={e => { setText(e.target.value); adjust(e.target) }}
        onKeyDown={onKey}
        onFocus={() => setFocus(true)}
        onBlur={() => {
          setFocus(false)
          if (!text.trim()) onClose()
        }}
        rows={1}
        placeholder="发送单独的消息…"
        style={{
          width: '100%', border: 'none', outline: 'none', resize: 'none',
          fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.55,
          background: 'transparent', color: 'var(--ink)',
          minHeight: 22, maxHeight: MAX_HEIGHT, padding: '2px 0',
          overflowY: 'auto',
        }}
      />
    </div>
  )
}

function getModelIcon(model: ModelInfo): string | null {
  const webMap: Record<string, string> = {
    'web:chatgpt':  iconChatGPT,
    'web:claude':   iconClaude,
    'web:gemini':   iconGemini,
    'web:kimi':     iconKIMI,
    'web:glm':      iconGLM,
    'web:deepseek': iconDeepSeek,
  }
  if (model.id in webMap) return webMap[model.id]

  const vendorMap: Record<string, string> = {
    'OpenAI':      iconChatGPT,
    'Anthropic':   iconClaude,
    'Google':      iconGemini,
    'DeepSeek':    iconDeepSeek,
    'Moonshot AI': iconKIMI,
    '阿里云':       iconQwen,
    '智谱 AI':      iconGLM,
    'MiniMax':     iconMiniMax,
    'MiMo':        iconXiaoMiMiMo,
  }
  return vendorMap[model.vendor] ?? null
}

function ModelBadge({ model, status, configured, size = 24, fontSize = 10 }: {
  model: ModelInfo; status?: string; configured?: boolean; size?: number; fontSize?: number
}) {
  const icon = getModelIcon(model)

  // 小圆点颜色：streaming=黄，error=红（已配置时上次对话失败），未配置=灰，否则绿
  const dotColor = status === 'streaming'
    ? '#ffba00'
    : status === 'error' && configured !== false
      ? '#dc2626'
      : configured === false
        ? '#aaa'
        : '#1faa6b'

  return (
    <span style={{
      width: size, height: size, borderRadius: '50%',
      background: icon ? '#f0f2f7' : model.color,
      color: '#fff',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 800, fontSize, position: 'relative',
      boxShadow: '0 0 0 2px #fff', flexShrink: 0,
    }}>
      {icon
        ? <img src={icon} alt={model.name} style={{ width: '78%', height: '78%', objectFit: 'contain', borderRadius: '50%' }} />
        : model.glyph
      }
      {status !== undefined && (
        <span style={{
          position: 'absolute', right: -1, bottom: -1, width: 8, height: 8, borderRadius: '50%',
          background: dotColor,
          border: '2px solid #fff',
        }} />
      )}
    </span>
  )
}

function UserBubble({ text }: { text: string }) {
  return (
    <div style={{
      alignSelf: 'flex-end', maxWidth: '90%',
      padding: '8px 12px', borderRadius: '12px 12px 3px 12px',
      background: 'var(--accent)', color: '#fff',
      fontSize: 12.5, lineHeight: 1.55, whiteSpace: 'pre-wrap', wordBreak: 'break-word',
    }}>
      {text}
    </div>
  )
}

function AssistantBubble({ text, streaming, model }: { text: string; streaming: boolean; model: ModelInfo }) {
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (copiedTimer.current) clearTimeout(copiedTimer.current) }, [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.cssText = 'position:fixed;left:-9999px;top:0'
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy') } catch { /* ignore */ }
      document.body.removeChild(ta)
    }
    setCopied(true)
    if (copiedTimer.current) clearTimeout(copiedTimer.current)
    copiedTimer.current = setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div>
      <div style={{ maxWidth: '96%' }}>
        <MarkdownContent
          text={text}
          fontSize={12.5}
          lineHeight={1.65}
          color="var(--ink-2)"
        />
        {streaming && (
          <span style={{
            display: 'inline-block', width: 6, height: 13, marginLeft: 2,
            background: 'var(--ink)', verticalAlign: '-3px',
            animation: 'mar-blink 1s steps(2) infinite',
          }} />
        )}
      </div>
      {!streaming && text && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 5, color: 'var(--muted-2)', fontSize: 10.5 }}>
          <Tooltip label="复制最近对话" placement="top">
            <button
              onClick={copy}
              aria-live="polite"
              className={copied ? 'copy-btn copied' : 'copy-btn'}
              style={{
                background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                color: copied ? 'var(--accent)' : 'var(--muted-2)',
                display: 'inline-flex', alignItems: 'center', gap: 3,
                transition: 'color .18s ease',
              }}
            >
              <span className="copy-icon" style={{ display: 'inline-flex', transition: 'transform .18s ease' }}>
                {copied ? <IconCheck size={12} /> : <IconCopy size={12} />}
              </span>
              <span>{copied ? '已复制' : '复制'}</span>
            </button>
          </Tooltip>
        </div>
      )}
    </div>
  )
}

function IconBtn({ children, onClick, disabled, title }: {
  children: React.ReactNode; onClick: () => void; disabled?: boolean; title?: string
}) {
  return (
    <Tooltip label={title ?? ''} placement="bottom" disabled={!title || disabled}>
      <button
        onClick={onClick}
        disabled={disabled}
        aria-label={title}
        style={{
          width: 26, height: 26, borderRadius: 7, border: 'none', background: 'transparent',
          color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          opacity: disabled ? 0.4 : 1,
        }}
      >
        {children}
      </button>
    </Tooltip>
  )
}
