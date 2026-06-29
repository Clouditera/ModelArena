import React, { useEffect, useMemo, useRef, useState } from 'react'
import ReactDOM from 'react-dom'
import ReactMarkdown from 'react-markdown'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import type { ModelInfo, Message } from '@model-arena/core'
import { IconCopy, IconCheck } from './Icons'
import summaryClickedIcon from '../../public/icons/summary_clicked.svg'
import summaryUnclickedIcon from '../../public/icons/summary_unclicked.svg'

const SUMMARY_PROXY_URL =
  (import.meta as any).env?.VITE_SUMMARY_PROXY_URL
  ?? 'https://modelarena-summary-proxy.YOUR-SUBDOMAIN.workers.dev'
const ZHIPU_MODEL = 'GLM-4-Flash-250414'

interface Pane {
  id: string
  modelId: string
  messages: Message[]
  streamingText?: string
  status: 'idle' | 'streaming' | 'error'
  error?: string
}

interface Props {
  open: boolean
  onClose: () => void
  panes: Pane[]
  findModel: (modelId: string) => ModelInfo
}

const SUMMARY_PROMPT_PREFIX = `请对以下多个大模型针对同一问题的回答进行总结归纳，输出统一观点、共识与分歧。要求：
1) 字数严格控制在 1000 字以内；
2) 结构清晰，可使用要点或小节；
3) 客观中立，避免重复内容；
4) 直接给出总结，不要重复原文。

以下是各模型的回答：

`

function buildSummaryInput(panes: Pane[], findModel: (id: string) => ModelInfo): { question: string; body: string } {
  // 取最近一条用户消息作为问题
  const lastUserMsg = [...panes[0]?.messages ?? []].reverse().find(m => m.role === 'user')?.content ?? ''

  const sections = panes
    .map(p => {
      const last = [...p.messages].reverse().find(m => m.role === 'assistant')
      const text = last?.content?.trim() ?? p.streamingText?.trim() ?? ''
      if (!text) return null
      const model = findModel(p.modelId)
      return `【${model.name}】\n${text}`
    })
    .filter(Boolean)
    .join('\n\n----------\n\n')

  return { question: lastUserMsg, body: sections }
}

export function SummaryFloatingButton({ onClick, active, busy = false }: { onClick: () => void; active: boolean; busy?: boolean }) {
  const [hover, setHover] = useState(false)
  const showTip = hover && !active
  const showSpinner = busy && hover && !active
  const handleClick = () => { if (!busy) onClick() }
  return (
    <div
      style={{
        position: 'absolute',
        right: 22,
        bottom: 8,
        width: 60,
        height: 60,
        zIndex: 30,
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {/* 气泡提示 */}
      <div
        style={{
          position: 'absolute',
          bottom: 'calc(100% + 10px)',
          left: '50%',
          transform: `translateX(-50%) translateY(${showTip ? '0' : '4px'})`,
          opacity: showTip ? 1 : 0,
          pointerEvents: 'none',
          transition: 'opacity .15s ease, transform .15s ease',
          background: 'rgba(15,22,38,.92)',
          color: '#fff',
          fontSize: 12,
          fontWeight: 500,
          padding: '6px 10px',
          borderRadius: 8,
          whiteSpace: 'nowrap',
          boxShadow: '0 6px 18px -8px rgba(15,22,38,.4)',
        }}
      >
        {busy ? '其他模型对话进行中，请稍候…' : '总结各模型观点'}
        {/* 气泡尾巴 */}
        <span
          style={{
            position: 'absolute',
            top: '100%',
            left: '50%',
            transform: 'translateX(-50%)',
            width: 0,
            height: 0,
            borderLeft: '6px solid transparent',
            borderRight: '6px solid transparent',
            borderTop: '6px solid rgba(15,22,38,.92)',
          }}
        />
      </div>

      <button
        onClick={handleClick}
        aria-label="总结"
        aria-busy={busy}
        disabled={busy}
        style={{
          width: 60,
          height: 60,
          padding: 0,
          border: 'none',
          background: 'transparent',
          cursor: busy ? 'wait' : 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'transform .15s ease, opacity .15s ease',
          transform: hover && !busy ? 'scale(1.08)' : active ? 'scale(1.05)' : 'scale(1)',
          opacity: busy ? 0.55 : 1,
          position: 'relative',
        }}
      >
        <img
          src={summaryClickedIcon}
          alt="总结"
          style={{ width: 60, height: 60, display: 'block', visibility: active ? 'visible' : 'hidden', position: 'absolute' }}
        />
        <img
          src={summaryUnclickedIcon}
          alt="总结"
          style={{ width: 60, height: 60, display: 'block', visibility: active ? 'hidden' : 'visible' }}
        />
        {showSpinner && (
          <span
            style={{
              position: 'absolute',
              width: 30,
              height: 30,
              border: '3px solid rgba(47,91,255,.18)',
              borderTopColor: '#2f5bff',
              borderRadius: '50%',
              animation: 'mar-spin .9s linear infinite',
              pointerEvents: 'none',
            }}
          />
        )}
      </button>
    </div>
  )
}

export default function SummaryModal({ open, onClose, panes, findModel }: Props) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [copied, setCopied] = useState(false)
  const [exporting, setExporting] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const { question, body } = useMemo(() => buildSummaryInput(panes, findModel), [panes, findModel])

  useEffect(() => {
    if (!open) return
    // 弹窗打开时自动触发总结
    runSummary()
    return () => {
      abortRef.current?.abort()
      abortRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // ESC 关闭
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const runSummary = async () => {
    if (!body) {
      setStatus('error')
      setErrorMsg('暂无可总结的模型回答，请先让模型生成内容后再试。')
      return
    }
    setStatus('loading')
    setText('')
    setErrorMsg('')
    const ac = new AbortController()
    abortRef.current = ac
    const prompt = SUMMARY_PROMPT_PREFIX +
      (question ? `用户问题：${question}\n\n` : '') + body +
      `\n\n请直接输出总结正文，字数严格不超过 1000 字。`
    let acc = ''
    try {
      const res = await fetch(SUMMARY_PROXY_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: ZHIPU_MODEL,
          stream: true,
          messages: [{ role: 'user', content: prompt }],
        }),
        signal: ac.signal,
      })
      if (!res.ok) {
        const errText = await res.text().catch(() => '')
        throw new Error(`HTTP ${res.status} ${errText.slice(0, 200)}`)
      }
      if (!res.body) throw new Error('响应体为空')

      const reader = res.body.getReader()
      const decoder = new TextDecoder('utf-8')
      let buf = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += decoder.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const raw of lines) {
          const line = raw.trim()
          if (!line.startsWith('data:')) continue
          const payload = line.slice(5).trim()
          if (!payload || payload === '[DONE]') continue
          try {
            const obj = JSON.parse(payload)
            const delta: string = obj.choices?.[0]?.delta?.content ?? ''
            if (delta) {
              acc += delta
              setText(acc)
            }
          } catch { /* 忽略心跳/空行 */ }
        }
      }
      setStatus('done')
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      setStatus('error')
      const msg = String((err as Error).message ?? err)
      setErrorMsg(`总结生成失败：${msg}`)
    }
  }

  const handleCopy = async () => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  const handleExportPDF = async () => {
    if (!text || exporting) return
    setExporting(true)
    let offscreen: HTMLDivElement | null = null
    try {
      // 1) 构造离屏 DOM 容器（A4 宽度 794px @ 96dpi），用浏览器原生渲染中文
      offscreen = document.createElement('div')
      offscreen.style.cssText = [
        'position:fixed', 'left:-99999px', 'top:0', 'width:794px',
        'padding:48px 56px', 'background:#ffffff', 'color:#1f2937',
        'font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',
        'font-size:14px', 'line-height:1.75', 'box-sizing:border-box', 'z-index:-1',
      ].join(';')
      offscreen.innerHTML = `
        <div style="font-size:20px;font-weight:700;margin-bottom:8px;color:#0f1626">ModelArena 多模型观点总结</div>
        <div style="color:#6b7280;font-size:12px;margin-bottom:18px">
          生成时间：${escapeHtml(new Date().toLocaleString('zh-CN'))}
        </div>
        ${question
          ? `<div style="background:#f4f5fa;border-left:3px solid #2f5bff;padding:10px 12px;border-radius:4px;margin-bottom:18px;color:#374151;font-size:13px;white-space:pre-wrap;word-break:break-word">
              <strong>用户问题：</strong>${escapeHtml(question)}
            </div>`
          : ''}
        <div style="word-break:break-word">${renderMarkdownToHtml(text)}</div>
      `
      document.body.appendChild(offscreen)

      // 2) html2canvas 渲染（2x 倍率提高清晰度）
      const canvas = await html2canvas(offscreen, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      })

      // 3) 用 jsPDF 按 A4 分页填充图像
      const pdf = new jsPDF({ unit: 'pt', format: 'a4' })
      const pageW = pdf.internal.pageSize.getWidth()
      const pageH = pdf.internal.pageSize.getHeight()
      const imgW = pageW
      const imgH = (canvas.height * imgW) / canvas.width
      const imgData = canvas.toDataURL('image/jpeg', 0.92)

      if (imgH <= pageH) {
        pdf.addImage(imgData, 'JPEG', 0, 0, imgW, imgH)
      } else {
        // 多页：按 canvas 像素切片
        const pageCanvasH = Math.floor((canvas.width * pageH) / imgW)
        let renderedH = 0
        const sliceCanvas = document.createElement('canvas')
        sliceCanvas.width = canvas.width
        const ctx = sliceCanvas.getContext('2d')!
        while (renderedH < canvas.height) {
          const sliceH = Math.min(pageCanvasH, canvas.height - renderedH)
          sliceCanvas.height = sliceH
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, sliceCanvas.width, sliceH)
          ctx.drawImage(
            canvas,
            0, renderedH, canvas.width, sliceH,
            0, 0, canvas.width, sliceH,
          )
          const sliceData = sliceCanvas.toDataURL('image/jpeg', 0.92)
          const sliceImgH = (sliceH * imgW) / canvas.width
          if (renderedH > 0) pdf.addPage()
          pdf.addImage(sliceData, 'JPEG', 0, 0, imgW, sliceImgH)
          renderedH += sliceH
        }
      }

      // 4) 生成 blob，通过 chrome.downloads 触发原生「另存为」对话框
      const blob = pdf.output('blob')
      const blobUrl = URL.createObjectURL(blob)
      const suggested = `${buildDefaultFileName(text, question)}.pdf`

      const chromeDownloads = (globalThis as any).chrome?.downloads
      if (chromeDownloads?.download) {
        chromeDownloads.download(
          { url: blobUrl, filename: suggested, saveAs: true },
          () => { setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000) },
        )
      } else {
        // 回退：普通下载链接（仍会有浏览器自带的另存为提示，取决于浏览器设置）
        const a = document.createElement('a')
        a.href = blobUrl
        a.download = suggested
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
      }
    } catch (err) {
      alert('导出 PDF 失败：' + ((err as Error).message ?? String(err)))
    } finally {
      if (offscreen) offscreen.remove()
      setExporting(false)
    }
  }

  if (!open) return null

  const charCount = text.length

  return ReactDOM.createPortal(
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(15,22,38,.36)',
        display: 'flex', alignItems: 'stretch', justifyContent: 'flex-end',
        animation: 'mar-fade-in .12s ease-out',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: 'calc(33.3333vw - 10px)', height: 'calc(100vh - 20px)',
          marginTop: 10, marginBottom: 10, marginRight: 10,
          minWidth: 360,
          background: '#fff',
          borderRadius: 14,
          display: 'flex', flexDirection: 'column',
          boxShadow: '-12px 0 36px -12px rgba(15,22,38,.22), -4px 0 12px -4px rgba(15,22,38,.12)',
          overflow: 'hidden',
          animation: 'mar-slide-in-right .18s ease-out',
        }}
      >
        {/* 标题栏 */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 14px 12px 16px',
          borderBottom: '1px solid var(--hairline)',
          background: 'linear-gradient(180deg, #f7f8fc, #fff)',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <img src={summaryClickedIcon} alt="" style={{ width: 28, height: 28 }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>多模型观点总结</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <ToolButton
              disabled={status !== 'done' || !text}
              onClick={handleCopy}
              title="复制总结内容"
              data-copied={copied ? 'true' : 'false'}
            >
              <span style={{ display: 'inline-flex', color: copied ? 'var(--accent)' : 'inherit', transition: 'color .18s ease' }}>
                {copied ? <IconCheck size={13} /> : <IconCopy size={13} />}
              </span>
              <span style={{ fontSize: 12, color: copied ? 'var(--accent)' : 'inherit', transition: 'color .18s ease' }}>
                {copied ? '已复制' : '复制'}
              </span>
            </ToolButton>
            <ToolButton
              disabled={status !== 'done' || !text || exporting}
              onClick={handleExportPDF}
              title="导出为 PDF 文件"
            >
              <IconPdf size={13} />
              <span style={{ fontSize: 12 }}>{exporting ? '导出中…' : '导出 PDF'}</span>
            </ToolButton>
            <button
              onClick={onClose}
              title="关闭"
              style={{
                marginLeft: 4, width: 28, height: 28, borderRadius: 8,
                border: 'none', background: 'transparent', color: 'var(--muted)',
                cursor: 'pointer', fontSize: 18, lineHeight: 1,
              }}
            >×</button>
          </div>
        </div>

        {/* 内容 */}
        <div style={{
          flex: 1, minHeight: 0, overflowY: 'auto',
          padding: '14px 18px',
          background: '#fcfcfe',
        }}>
          {status === 'loading' && !text && (
            <div style={{ color: 'var(--muted)', fontSize: 13, padding: '10px 0' }}>
              <span className="mar-dot-pulse" />
              <span style={{ marginLeft: 8 }}>正在总结各模型观点…</span>
            </div>
          )}
          {status === 'error' && (
            <div style={{
              padding: '10px 12px', borderRadius: 8,
              background: '#fff5f5', border: '1px solid #fecdd3',
              color: '#be123c', fontSize: 12.5, lineHeight: 1.6,
            }}>
              {errorMsg}
              <div style={{ marginTop: 8 }}>
                <button onClick={runSummary} style={{
                  border: '1px solid #fecdd3', background: '#fff', color: '#be123c',
                  borderRadius: 6, padding: '3px 10px', fontSize: 12, cursor: 'pointer',
                }}>重试</button>
              </div>
            </div>
          )}
          {text && (
            <div className="mar-summary-md" style={{
              fontSize: 13.5, lineHeight: 1.75, color: 'var(--ink-2)',
              wordBreak: 'break-word',
            }}>
              <ReactMarkdown
                components={{
                  h1: ({ children }) => <div style={{ fontSize: 19, fontWeight: 700, margin: '14px 0 8px', color: 'var(--ink)' }}>{children}</div>,
                  h2: ({ children }) => <div style={{ fontSize: 17, fontWeight: 700, margin: '12px 0 6px', color: 'var(--ink)' }}>{children}</div>,
                  h3: ({ children }) => <div style={{ fontSize: 15.5, fontWeight: 700, margin: '10px 0 4px', color: 'var(--ink)' }}>{children}</div>,
                  h4: ({ children }) => <div style={{ fontSize: 14.5, fontWeight: 700, margin: '8px 0 4px', color: 'var(--ink)' }}>{children}</div>,
                  p:  ({ children }) => <p style={{ margin: '4px 0' }}>{children}</p>,
                  ul: ({ children }) => <ul style={{ margin: '4px 0', paddingLeft: 20 }}>{children}</ul>,
                  ol: ({ children }) => <ol style={{ margin: '4px 0', paddingLeft: 20 }}>{children}</ol>,
                  li: ({ children }) => <li style={{ margin: '2px 0' }}>{children}</li>,
                  strong: ({ children }) => <strong style={{ fontWeight: 700, color: 'var(--ink)' }}>{children}</strong>,
                }}
              >
                {text}
              </ReactMarkdown>
              {status === 'loading' && (
                <span style={{
                  display: 'inline-block', width: 6, height: 13, marginLeft: 2,
                  background: 'var(--ink)', verticalAlign: '-3px',
                  animation: 'mar-blink 1s steps(2) infinite',
                }} />
              )}
            </div>
          )}
        </div>

        {/* 底栏 */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '8px 16px', borderTop: '1px solid var(--hairline)',
          background: '#fafbfd', fontSize: 11.5, color: 'var(--muted)',
          flexShrink: 0,
        }}>
          <div>
            {status === 'loading' ? '生成中…' : status === 'done' ? '已完成' : status === 'error' ? '生成失败' : ''}
          </div>
          <div>
            字数：{charCount}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

function ToolButton({ children, onClick, disabled, title }: {
  children: React.ReactNode; onClick: () => void; disabled?: boolean; title?: string
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 4,
        padding: '5px 10px', borderRadius: 8,
        border: '1px solid var(--line-2)',
        background: disabled ? '#f5f6fa' : '#fff',
        color: disabled ? 'var(--muted-2)' : 'var(--ink-2)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontSize: 12, fontWeight: 500,
        transition: 'background .15s',
      }}
    >
      {children}
    </button>
  )
}

function IconPdf({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 1.5H4a1.5 1.5 0 0 0-1.5 1.5v10A1.5 1.5 0 0 0 4 14.5h8a1.5 1.5 0 0 0 1.5-1.5V6L9 1.5z" />
      <path d="M9 1.5V6h4.5" />
      <text x="5.2" y="12" fontSize="3.6" fontFamily="sans-serif" fontWeight="700" fill="currentColor" stroke="none">PDF</text>
    </svg>
  )
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]!)
}

// 把模型输出里的 markdown 标题/加粗/列表转成 PDF 用的 HTML 片段
function renderMarkdownToHtml(src: string): string {
  const lines = src.split('\n')
  const out: string[] = []
  let listType: 'ul' | 'ol' | null = null

  const closeList = () => {
    if (listType) { out.push(`</${listType}>`); listType = null }
  }

  const renderInline = (s: string) =>
    escapeHtml(s)
      .replace(/\*\*([^*]+)\*\*/g, '<strong style="font-weight:700;color:#0f1626">$1</strong>')
      .replace(/__([^_]+)__/g, '<strong style="font-weight:700;color:#0f1626">$1</strong>')
      .replace(/`([^`]+)`/g, '<code style="background:#f4f5fa;padding:1px 4px;border-radius:3px;font-family:monospace">$1</code>')

  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '')

    if (!line.trim()) { closeList(); continue }

    let m
    if ((m = /^####\s+(.*)$/.exec(line))) {
      closeList()
      out.push(`<div style="font-size:14px;font-weight:700;margin:8px 0 4px;color:#0f1626">${renderInline(m[1])}</div>`)
      continue
    }
    if ((m = /^###\s+(.*)$/.exec(line))) {
      closeList()
      out.push(`<div style="font-size:16px;font-weight:700;margin:10px 0 4px;color:#0f1626">${renderInline(m[1])}</div>`)
      continue
    }
    if ((m = /^##\s+(.*)$/.exec(line))) {
      closeList()
      out.push(`<div style="font-size:17px;font-weight:700;margin:12px 0 6px;color:#0f1626">${renderInline(m[1])}</div>`)
      continue
    }
    if ((m = /^#\s+(.*)$/.exec(line))) {
      closeList()
      out.push(`<div style="font-size:19px;font-weight:700;margin:14px 0 8px;color:#0f1626">${renderInline(m[1])}</div>`)
      continue
    }

    if ((m = /^\s*[-*]\s+(.*)$/.exec(line))) {
      if (listType !== 'ul') { closeList(); out.push('<ul style="margin:4px 0;padding-left:22px">'); listType = 'ul' }
      out.push(`<li style="margin:2px 0">${renderInline(m[1])}</li>`)
      continue
    }
    if ((m = /^\s*\d+\.\s+(.*)$/.exec(line))) {
      if (listType !== 'ol') { closeList(); out.push('<ol style="margin:4px 0;padding-left:22px">'); listType = 'ol' }
      out.push(`<li style="margin:2px 0">${renderInline(m[1])}</li>`)
      continue
    }

    closeList()
    out.push(`<p style="margin:4px 0">${renderInline(line)}</p>`)
  }
  closeList()
  return out.join('\n')
}

function formatStampForFilename(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
}

// 文件名优先取总结正文里的标题（markdown heading 或首行非空内容），
// 取不到时回退到用户问题前 5 字；再无则回退时间戳
function buildDefaultFileName(summary: string, question: string): string {
  const sanitize = (s: string) =>
    s.replace(/[\\/:*?"<>|\r\n\t]/g, '')
     .replace(/\s+/g, ' ')
     .trim()

  const lines = (summary ?? '').split('\n').map(l => l.trim()).filter(Boolean)

  // 1) 首个 markdown 标题（# / ## / ###...）
  const heading = lines.find(l => /^#{1,6}\s+/.test(l))
  if (heading) {
    const title = sanitize(heading.replace(/^#{1,6}\s+/, '').replace(/[*_`]/g, ''))
    if (title) return Array.from(title).slice(0, 40).join('')
  }

  // 2) 首行非空内容（去掉常见 markdown 标记）
  const firstLine = lines[0]
  if (firstLine) {
    const title = sanitize(firstLine.replace(/^[*_>\-#\s]+/, '').replace(/[*_`]/g, ''))
    if (title) return Array.from(title).slice(0, 40).join('')
  }

  // 3) 用户问题前 5 字
  const q = sanitize(question ?? '').replace(/\s/g, '')
  if (q) return Array.from(q).slice(0, 5).join('')

  // 4) 时间戳
  return `ModelArena-总结-${formatStampForFilename(new Date())}`
}
