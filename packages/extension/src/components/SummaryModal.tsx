import React, { useEffect, useMemo, useRef, useState } from 'react'
import ReactDOM from 'react-dom'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import type { ModelInfo, Message, SummaryConfig, SummaryScope, SummaryStyle, JudgeMetric } from '@model-arena/core'
import { DEFAULT_SUMMARY_CONFIG, DEFAULT_JUDGE_METRICS, useArenaStore } from '@model-arena/core'
import { IconCopy, IconCheck, IconRefresh } from './Icons'
import Tooltip from './Tooltip'
import MarkdownContent from './MarkdownContent'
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

const DEFAULT_PROMPT_PREFIX = `请对以下多个大模型针对同一问题的回答进行总结归纳，输出统一观点、共识与分歧。要求：
1) 字数严格控制在 1000 字以内；
2) 结构清晰，可使用要点或小节；
3) 客观中立，避免重复内容；
4) 直接给出总结，不要重复原文。

以下是各模型的回答：

`

function buildJudgePromptPrefix(metrics?: JudgeMetric[]): string {
  const list = metrics && metrics.length > 0 ? metrics : DEFAULT_JUDGE_METRICS
  const weightSum = list.reduce((s, m) => s + (m.weight ?? 1), 0)
  const lines = list.map((m, i) => {
    const w = m.weight ?? 1
    const name = (m.name ?? '').trim() || `维度${i + 1}`
    const desc = (m.description ?? '').trim()
    return `${i + 1}) ${name}（权重 ${w}）${desc ? '：' + desc : ''}`
  }).join('\n')
  return `请以"裁决者"视角对以下多个大模型针对同一问题的回答进行评估与总结。评分维度如下：
${lines}

要求：
1) 针对每个模型，为每个维度打 0-10 分并给出简短理由；
2) 使用加权总分（权重之和为 ${weightSum}）对模型进行综合排名；
3) 明确推荐综合表现最好的模型，并说明理由；
4) 最后给出一份 300 字以内的整体总结；
5) 使用 Markdown 表格或小节呈现，保持客观中立。

以下是各模型的回答：

`
}

function buildRolePromptPrefix(role?: SummaryConfig['role']): string {
  const identity = (role?.identity ?? '').trim() || '一位经验丰富的分析专家'
  const focus = (role?.focus ?? '').trim() || '综合角度'
  return `你是${identity}。请你从${focus}方面，对以下多个大模型针对同一问题的回答进行总结归纳，输出统一观点、共识与分歧。要求：
1) 字数严格控制在 1000 字以内；
2) 结构清晰，客观呈现，可使用 Markdown 要点或小节；
3) 突出你所设定的视角，避免机械复述原文。

以下是各模型的回答：

`
}

function buildCustomPromptPrefix(custom?: string): string {
  const trimmed = (custom ?? '').trim()
  if (!trimmed) return DEFAULT_PROMPT_PREFIX
  return `${trimmed}

以下是各模型的回答：

`
}

function buildSummaryPromptPrefix(cfg: SummaryConfig): string {
  switch (cfg.style) {
    case 'judge':  return buildJudgePromptPrefix(cfg.judgeMetrics)
    case 'role':   return buildRolePromptPrefix(cfg.role)
    case 'custom': return buildCustomPromptPrefix(cfg.custom)
    case 'default':
    default:       return DEFAULT_PROMPT_PREFIX
  }
}

function buildSummaryInput(
  panes: Pane[],
  findModel: (id: string) => ModelInfo,
  scope: SummaryScope,
): { question: string; body: string } {
  // 取最近一条用户消息作为问题
  const lastUserMsg = [...panes[0]?.messages ?? []].reverse().find(m => m.role === 'user')?.content ?? ''

  if (scope === 'multi') {
    // 汇总每个 pane 的完整对话
    const sections = panes
      .map(p => {
        if (!p.messages.length && !p.streamingText) return null
        const model = findModel(p.modelId)
        const lines: string[] = []
        p.messages.forEach((m, i) => {
          const label = m.role === 'user' ? '用户' : model.name
          const round = m.role === 'user' ? `Q${Math.floor(i / 2) + 1}` : `A${Math.floor(i / 2) + 1}`
          lines.push(`${round} ${label}：${m.content}`)
        })
        if (p.streamingText) {
          lines.push(`（进行中）${model.name}：${p.streamingText}`)
        }
        return `【${model.name}】\n${lines.join('\n')}`
      })
      .filter(Boolean)
      .join('\n\n----------\n\n')
    return { question: lastUserMsg, body: sections }
  }

  // latest：仅取每个 pane 最新一条 assistant 回答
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

/**
 * 计算总结缓存 key：把每个 pane 的模型 + 消息条数 + 最后一条消息内容
 * 和 SummaryConfig 归一化后做简单哈希，只要对话或配置任一项变化就会 miss。
 */
function computeSummaryCacheKey(
  panes: Pane[],
  findModel: (id: string) => ModelInfo,
  cfg: SummaryConfig,
): string {
  const parts: string[] = []
  for (const p of panes) {
    const last = p.messages[p.messages.length - 1]
    // 若还在流式，把 streamingText 也纳入
    const tail = p.streamingText ?? last?.content ?? ''
    parts.push(`${findModel(p.modelId).id}|${p.messages.length}|${tail}`)
  }
  const cfgKey = JSON.stringify({
    s: cfg.scope,
    y: cfg.style,
    r: cfg.role ?? null,
    c: cfg.custom ?? '',
    j: (cfg.judgeMetrics ?? []).map(m => [m.name ?? '', m.description ?? '', m.weight ?? 1]),
  })
  return `${djb2Hash(parts.join('||'))}_${djb2Hash(cfgKey)}`
}

/** djb2 32-bit 哈希，转 base36，够短且不同碰撞率低 */
function djb2Hash(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) | 0
  }
  return (h >>> 0).toString(36)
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
  const summaryConfig = useArenaStore(s => s.settings.summary) ?? DEFAULT_SUMMARY_CONFIG
  const updateSettings = useArenaStore(s => s.updateSettings)
  const getSummaryCache = useArenaStore(s => s.getSummaryCache)
  const putSummaryCache = useArenaStore(s => s.putSummaryCache)

  const [text, setText] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [copied, setCopied] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [modeSwitchOpen, setModeSwitchOpen] = useState(false)
  const [fromCache, setFromCache] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const { question, body } = useMemo(
    () => buildSummaryInput(panes, findModel, summaryConfig.scope),
    [panes, findModel, summaryConfig.scope],
  )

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

  const runSummary = async (override?: SummaryConfig, opts?: { force?: boolean }) => {
    const cfg = override ?? summaryConfig
    // 若切换了范围，重新用最新范围拼输入
    const { question: q2, body: b2 } = buildSummaryInput(panes, findModel, cfg.scope)
    if (!b2) {
      setStatus('error')
      setErrorMsg('暂无可总结的模型回答，请先让模型生成内容后再试。')
      setFromCache(false)
      return
    }

    // 命中缓存：直接展示
    const cacheKey = computeSummaryCacheKey(panes, findModel, cfg)
    if (!opts?.force) {
      const cached = getSummaryCache(cacheKey)
      if (cached) {
        abortRef.current?.abort()
        abortRef.current = null
        setText(cached)
        setErrorMsg('')
        setStatus('done')
        setFromCache(true)
        return
      }
    }

    setStatus('loading')
    setText('')
    setErrorMsg('')
    setFromCache(false)
    abortRef.current?.abort()
    const ac = new AbortController()
    abortRef.current = ac
    const promptPrefix = buildSummaryPromptPrefix(cfg)
    const prompt = promptPrefix +
      (q2 ? `用户问题：${q2}\n\n` : '') + b2 +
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
      // 完成后写入缓存
      if (acc.trim()) putSummaryCache(cacheKey, acc)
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
          width: 'calc(33.3333vw - 10px + 80px)', height: 'calc(100vh - 20px)',
          marginTop: 10, marginBottom: 10, marginRight: 10,
          minWidth: 440,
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, position: 'relative' }}>
            <ToolButton
              onClick={() => setModeSwitchOpen(v => !v)}
              title="切换总结范围与风格"
              data-active={modeSwitchOpen ? 'true' : 'false'}
            >
              <IconSwitch size={13} />
              <span style={{ fontSize: 12 }}>模式</span>
            </ToolButton>
            <ToolButton
              disabled={status === 'loading'}
              onClick={() => runSummary(undefined, { force: true })}
              title="强制重新生成总结（不使用缓存）"
            >
              <IconRefresh size={13} />
              <span style={{ fontSize: 12 }}>刷新</span>
            </ToolButton>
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
              <span style={{ fontSize: 12 }}>{exporting ? '导出中…' : '导出'}</span>
            </ToolButton>
            {modeSwitchOpen && (
              <ModeSwitchPopover
                value={summaryConfig}
                onCancel={() => setModeSwitchOpen(false)}
                onConfirm={(next) => {
                  setModeSwitchOpen(false)
                  // 保存到全局设置，作为下一次总结的默认
                  updateSettings({ summary: next })
                  // 立即以新配置重跑（下一帧读到新 config）
                  setTimeout(() => runSummary(next), 0)
                }}
              />
            )}
            <Tooltip label="关闭" placement="bottom">
              <button
                onClick={onClose}
                aria-label="关闭"
                style={{
                  marginLeft: 4, width: 28, height: 28, borderRadius: 8,
                  border: 'none', background: 'transparent', color: 'var(--muted)',
                  cursor: 'pointer', fontSize: 18, lineHeight: 1,
                }}
              >×</button>
            </Tooltip>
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
                <button onClick={() => runSummary()} style={{
                  border: '1px solid #fecdd3', background: '#fff', color: '#be123c',
                  borderRadius: 6, padding: '3px 10px', fontSize: 12, cursor: 'pointer',
                }}>重试</button>
              </div>
            </div>
          )}
          {text && (
            <div className="mar-summary-md" style={{ position: 'relative' }}>
              <MarkdownContent text={text} fontSize={13.5} lineHeight={1.75} />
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
            {status === 'loading' ? '生成中…'
              : status === 'done' ? (fromCache ? '已完成（缓存）' : '已完成')
              : status === 'error' ? '生成失败'
              : ''}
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

function ToolButton({ children, onClick, disabled, title, ...rest }: {
  children: React.ReactNode; onClick: () => void; disabled?: boolean; title?: string
} & Record<string, any>) {
  return (
    <Tooltip label={title ?? ''} placement="bottom" disabled={!title || disabled}>
      <button
        onClick={onClick}
        disabled={disabled}
        aria-label={title}
        {...rest}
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
    </Tooltip>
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

function IconSwitch({ size = 13 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5h9" />
      <path d="M9 2l3 3-3 3" />
      <path d="M13 11H4" />
      <path d="M7 14l-3-3 3-3" />
    </svg>
  )
}

function ModeSwitchPopover({
  value,
  onCancel,
  onConfirm,
}: {
  value: SummaryConfig
  onCancel: () => void
  onConfirm: (next: SummaryConfig) => void
}) {
  const [draft, setDraft] = useState<SummaryConfig>(value)

  // 点击外部关闭
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current) return
      if (rootRef.current.contains(e.target as Node)) return
      onCancel()
    }
    // 用捕获阶段避免受父级 stopPropagation 影响
    document.addEventListener('mousedown', onDown, true)
    return () => document.removeEventListener('mousedown', onDown, true)
  }, [onCancel])

  const scopeOptions: { key: SummaryScope; label: string }[] = [
    { key: 'latest', label: '最近对话' },
    { key: 'multi', label: '多轮对话' },
  ]
  const styleOptions: { key: SummaryStyle; label: string }[] = [
    { key: 'default', label: '默认' },
    { key: 'role', label: '角色' },
    { key: 'judge', label: '裁决' },
    { key: 'custom', label: '自定义' },
  ]

  const requiresRole = draft.style === 'role' && !(draft.role?.identity?.trim() || draft.role?.focus?.trim())
  const requiresCustom = draft.style === 'custom' && !draft.custom?.trim()
  const missingHint = requiresRole
    ? '角色定制风格需要先到「配置」→「总结配置」里填写身份与视角。'
    : requiresCustom
      ? '自定义风格需要先到「配置」→「总结配置」里填写自定义指令。'
      : ''

  return (
    <div
      ref={rootRef}
      style={{
        position: 'absolute', top: '100%', right: 0, marginTop: 8,
        width: 300, background: '#fff', borderRadius: 12,
        border: '1px solid var(--line-2)',
        boxShadow: '0 16px 40px -18px rgba(15,22,38,.24), 0 4px 12px -4px rgba(15,22,38,.12)',
        padding: '12px 14px 14px', zIndex: 30,
      }}
    >
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>范围</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 12 }}>
        {scopeOptions.map(o => {
          const active = draft.scope === o.key
          return (
            <button
              key={o.key}
              onClick={() => setDraft(d => ({ ...d, scope: o.key }))}
              style={{
                padding: '7px 10px', borderRadius: 8,
                border: `1px solid ${active ? '#2f5bff' : 'var(--line-2)'}`,
                background: active ? 'rgba(47,91,255,.08)' : '#fff',
                color: active ? '#2f5bff' : 'var(--ink-2)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer',
                transition: 'all .15s',
              }}
            >
              {o.label}
            </button>
          )
        })}
      </div>

      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink)', marginBottom: 6 }}>风格</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {styleOptions.map(o => {
          const active = draft.style === o.key
          return (
            <button
              key={o.key}
              onClick={() => setDraft(d => ({ ...d, style: o.key }))}
              style={{
                padding: '7px 10px', borderRadius: 8,
                border: `1px solid ${active ? '#2f5bff' : 'var(--line-2)'}`,
                background: active ? 'rgba(47,91,255,.08)' : '#fff',
                color: active ? '#2f5bff' : 'var(--ink-2)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer',
                transition: 'all .15s',
              }}
            >
              {o.label}
            </button>
          )
        })}
      </div>

      {missingHint && (
        <div style={{
          marginTop: 10, padding: '8px 10px', borderRadius: 8,
          background: '#fff8e1', border: '1px solid #ffe082',
          color: '#8d6e00', fontSize: 11.5, lineHeight: 1.5,
        }}>
          ⚠ {missingHint}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 12 }}>
        <button
          onClick={onCancel}
          style={{
            padding: '6px 12px', borderRadius: 7,
            border: '1px solid var(--line-2)', background: '#fff',
            color: 'var(--ink-2)', fontSize: 12, cursor: 'pointer',
          }}
        >取消</button>
        <button
          onClick={() => onConfirm(draft)}
          style={{
            padding: '6px 14px', borderRadius: 7, border: 'none',
            background: '#2f5bff', color: '#fff',
            fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}
        >确定</button>
      </div>
    </div>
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
