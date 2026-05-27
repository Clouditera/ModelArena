'use client'

import { useRef, useState, useEffect, KeyboardEvent } from 'react'
import { IconSend, IconStop } from '@/components/ui/Icons'

interface Props {
  paneCount: number
  streaming: boolean
  onSend: (text: string) => void
  onStopAll: () => void
}

export default function Composer({ paneCount, streaming, onSend, onStopAll }: Props) {
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)

  const adjust = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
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
    <div style={{
      padding: '14px 24px 22px',
      background: 'linear-gradient(180deg, rgba(246,247,251,0) 0%, var(--bg) 30%)',
    }}>
      <div style={{
        display: 'flex', alignItems: 'flex-end', gap: 10,
        background: '#fff', borderRadius: 18,
        border: `1px solid ${focus ? 'rgba(47,91,255,.5)' : 'var(--line-2)'}`,
        padding: '10px 12px 10px 16px',
        boxShadow: focus
          ? '0 0 0 4px rgba(47,91,255,.08), 0 10px 30px -16px rgba(15,22,38,.18)'
          : '0 1px 0 rgba(15,22,38,.03), 0 10px 30px -16px rgba(15,22,38,.16)',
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
          placeholder={`请输入你的问题 — 将广播给 ${paneCount} 个模型`}
          style={{
            flex: 1, border: 'none', outline: 'none', resize: 'none',
            fontFamily: 'inherit', fontSize: 14.5, lineHeight: 1.5,
            background: 'transparent', color: 'var(--ink)',
            minHeight: 26, maxHeight: 160, padding: '6px 0',
          }}
        />
        {streaming ? (
          <button onClick={onStopAll} title="停止全部" style={{
            width: 36, height: 36, borderRadius: 12, border: 'none',
            background: '#d97706', color: '#fff',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <IconStop />
          </button>
        ) : (
          <button onClick={submit} disabled={!text.trim()} title="发送" style={{
            width: 36, height: 36, borderRadius: 12, border: 'none',
            background: text.trim() ? 'var(--ink)' : '#e5e7ee',
            color: text.trim() ? '#fff' : 'var(--muted-2)',
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            transition: 'background .15s',
          }}>
            <IconSend />
          </button>
        )}
      </div>

      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginTop: 8, color: 'var(--muted-2)', fontSize: 11.5,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '3px 9px', borderRadius: 999,
            background: 'var(--accent-soft)', color: 'var(--accent-ink)',
            fontWeight: 600, fontSize: 11.5,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} />
            广播到 {paneCount} 路
          </span>
          <span>独立上下文 · 独立流式</span>
        </div>
        <div>
          <Kbd>Enter</Kbd> 发送 · <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> 换行
        </div>
      </div>
    </div>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span style={{
      display: 'inline-block', padding: '1px 6px',
      background: '#eef0f5', borderRadius: 5,
      fontFamily: 'var(--font-mono)', fontSize: 10.5, color: 'var(--muted)',
    }}>
      {children}
    </span>
  )
}
