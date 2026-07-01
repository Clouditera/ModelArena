import React, { useRef, useState, KeyboardEvent } from 'react'
import { IconSend, IconStop } from './Icons'
import Tooltip from './Tooltip'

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
          placeholder={`问 ${paneCount} 个模型…   Enter 发送 · Shift+Enter 换行`}
          style={{
            flex: 1, border: 'none', outline: 'none', resize: 'none',
            fontFamily: 'inherit', fontSize: 13.5, lineHeight: 1.5,
            background: 'transparent', color: 'var(--ink)',
            minHeight: 24, maxHeight: 120, padding: '3px 0',
          }}
        />
        {streaming ? (
          <Tooltip label="停止全部" placement="top">
            <button onClick={onStopAll} style={{
              width: 32, height: 32, borderRadius: 10, border: 'none',
              background: '#d97706', color: '#fff',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}>
              <IconStop size={14} />
            </button>
          </Tooltip>
        ) : (
          <Tooltip label="发送" placement="top" disabled={!text.trim()}>
            <button onClick={submit} disabled={!text.trim()} style={{
              width: 32, height: 32, borderRadius: 10, border: 'none',
              background: text.trim() ? 'var(--ink)' : '#e5e7ee',
              color: text.trim() ? '#fff' : 'var(--muted-2)',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              transition: 'background .15s', flexShrink: 0,
            }}>
              <IconSend size={14} />
            </button>
          </Tooltip>
        )}
      </div>
    </div>
  )
}
