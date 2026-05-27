import React, { useRef, useState, KeyboardEvent } from 'react'
import { IconSend, IconStop } from './Icons'

interface Props {
  paneCount: number
  streaming: boolean
  onSend: (text: string) => void
  onStopAll: () => void
}

export default function MiniComposer({ paneCount, streaming, onSend, onStopAll }: Props) {
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)

  const adjust = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 120) + 'px'
  }

  const submit = () => {
    const trimmed = text.trim()
    if (!trimmed || streaming) return
    onSend(trimmed)
    setText('')
    if (ref.current) ref.current.style.height = 'auto'
  }

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div style={{ padding: '8px 10px 12px', background: 'linear-gradient(0deg, var(--bg) 60%, transparent)', flexShrink: 0 }}>
      <div style={{
        display: 'flex', alignItems: 'flex-end', gap: 8,
        background: '#fff', borderRadius: 14,
        border: `1px solid ${focus ? 'rgba(47,91,255,.5)' : 'var(--line-2)'}`,
        padding: '8px 10px 8px 12px',
        boxShadow: focus
          ? '0 0 0 3px rgba(47,91,255,.08)'
          : '0 1px 0 rgba(15,22,38,.03), 0 8px 20px -12px rgba(15,22,38,.14)',
        transition: 'border-color .15s, box-shadow .15s',
      }}>
        <textarea
          ref={ref}
          value={text}
          onChange={e => { setText(e.target.value); adjust(e.target) }}
          onKeyDown={onKey}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          rows={1}
          placeholder={`问 ${paneCount} 个模型…`}
          style={{
            flex: 1, border: 'none', outline: 'none', resize: 'none',
            fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.5,
            background: 'transparent', color: 'var(--ink)',
            minHeight: 24, maxHeight: 120, padding: '3px 0',
          }}
        />
        {streaming ? (
          <button onClick={onStopAll} title="停止全部" style={{
            width: 32, height: 32, borderRadius: 10, border: 'none',
            background: '#d97706', color: '#fff',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <IconStop size={14} />
          </button>
        ) : (
          <button onClick={submit} disabled={!text.trim()} title="发送" style={{
            width: 32, height: 32, borderRadius: 10, border: 'none',
            background: text.trim() ? 'var(--ink)' : '#e5e7ee',
            color: text.trim() ? '#fff' : 'var(--muted-2)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            transition: 'background .15s', flexShrink: 0,
          }}>
            <IconSend size={14} />
          </button>
        )}
      </div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginTop: 5, fontSize: 10.5, color: 'var(--muted-2)', padding: '0 2px',
      }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 4,
          padding: '2px 7px', borderRadius: 999,
          background: 'var(--accent-soft)', color: 'var(--accent-ink)',
          fontWeight: 600,
        }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)', display: 'inline-block' }} />
          广播到 {paneCount} 路
        </span>
        <span>Enter 发送 · Shift+Enter 换行</span>
      </div>
    </div>
  )
}
