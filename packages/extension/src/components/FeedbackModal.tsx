import React, { useEffect, useRef, useState } from 'react'
import ReactDOM from 'react-dom'
import { IconCopy } from './Icons'

const FEEDBACK_URL =
  (import.meta as any).env?.VITE_SUMMARY_PROXY_URL
    ? `${(import.meta as any).env.VITE_SUMMARY_PROXY_URL.replace(/\/$/, '')}/feedback`
    : 'https://model-summary.clouditera.online/feedback'

interface Props {
  open: boolean
  onClose: () => void
  extensionVersion?: string
}

interface PreviewImage {
  id: string
  dataUrl: string
  name: string
  sizeKB: number
}

const MAX_IMAGES = 6
const MAX_IMAGE_SIZE_MB = 5

export default function FeedbackModal({ open, onClose, extensionVersion }: Props) {
  const [text, setText] = useState('')
  const [images, setImages] = useState<PreviewImage[]>([])
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')
  const [result, setResult] = useState<{
    feishu?: { ok: boolean; error?: string }
    linear?: { ok: boolean; url?: string; error?: string }
    imageUploads?: Array<{ name: string; url?: string; error?: string }>
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // 弹窗打开时自动聚焦输入框 + 重置状态
  useEffect(() => {
    if (!open) return
    setText('')
    setImages([])
    setStatus('idle')
    setErrorMsg('')
    setResult(null)
    setTimeout(() => textareaRef.current?.focus(), 50)
  }, [open])

  // ESC 关闭
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && status !== 'submitting') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, status])

  // 粘贴图片
  const handlePaste = (e: React.ClipboardEvent) => {
    if (!e.clipboardData) return
    const items = Array.from(e.clipboardData.items).filter(i => i.type.startsWith('image/'))
    if (!items.length) return
    e.preventDefault()
    items.forEach(it => {
      const blob = it.getAsFile()
      if (blob) addImageFile(blob)
    })
  }

  const addImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) return
    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setErrorMsg(`图片 ${file.name} 超过 ${MAX_IMAGE_SIZE_MB}MB，已跳过`)
      return
    }
    setImages(prev => {
      if (prev.length >= MAX_IMAGES) {
        setErrorMsg(`最多 ${MAX_IMAGES} 张图片`)
        return prev
      }
      return prev
    })
    const reader = new FileReader()
    reader.onload = () => {
      setImages(prev => {
        if (prev.length >= MAX_IMAGES) return prev
        return [...prev, {
          id: Math.random().toString(36).slice(2),
          dataUrl: reader.result as string,
          name: file.name || `pasted-${Date.now()}.png`,
          sizeKB: Math.round(file.size / 1024),
        }]
      })
    }
    reader.readAsDataURL(file)
  }

  const handleFiles = (files: FileList | null) => {
    if (!files) return
    Array.from(files).forEach(addImageFile)
  }

  const removeImage = (id: string) => {
    setImages(prev => prev.filter(i => i.id !== id))
  }

  const submit = async () => {
    const trimmed = text.trim()
    if (!trimmed) {
      setErrorMsg('请填写反馈内容')
      return
    }
    setStatus('submitting')
    setErrorMsg('')
    try {
      const res = await fetch(FEEDBACK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          images: images.map(img => ({ name: img.name, dataUrl: img.dataUrl })),
          extensionVersion,
          userAgent: navigator.userAgent,
        }),
      })
      const data = await res.json().catch(() => ({})) as {
        ok?: boolean
        feishu?: { ok: boolean; error?: string }
        linear?: { ok: boolean; error?: string; url?: string }
        imageUploads?: Array<{ name: string; url?: string; error?: string }>
        error?: string
      }
      if (!res.ok && !data.ok) {
        throw new Error(data.error || `HTTP ${res.status}`)
      }
      setResult({
        feishu: data.feishu,
        linear: data.linear,
        imageUploads: data.imageUploads,
      })
      setStatus('success')
    } catch (e) {
      setStatus('error')
      setErrorMsg(`提交失败：${(e as Error).message}`)
    }
  }

  if (!open) return null

  return ReactDOM.createPortal(
    <div
      onClick={() => { if (status !== 'submitting') onClose() }}
      style={{
        position: 'fixed', inset: 0, zIndex: 9998,
        background: 'rgba(15,22,38,.36)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        animation: 'mar-fade-in .12s ease-out',
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          width: 520, maxHeight: '85vh',
          background: '#fff', borderRadius: 14,
          display: 'flex', flexDirection: 'column',
          boxShadow: '0 24px 60px -16px rgba(15,22,38,.28), 0 8px 18px -6px rgba(15,22,38,.16)',
          overflow: 'hidden',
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
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink)' }}>意见反馈</div>
          <button
            onClick={onClose}
            disabled={status === 'submitting'}
            title="关闭"
            style={{
              width: 28, height: 28, borderRadius: 8,
              border: 'none', background: 'transparent', color: 'var(--muted)',
              cursor: 'pointer', fontSize: 18, lineHeight: 1,
              opacity: status === 'submitting' ? 0.4 : 1,
            }}
          >×</button>
        </div>

        {/* 内容 */}
        <div style={{ padding: '14px 16px', overflowY: 'auto', flex: 1, minHeight: 0 }}>
          {status === 'success' ? (
            <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.75 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🎉</div>
              <div style={{ fontWeight: 600, color: 'var(--ink)', marginBottom: 8 }}>反馈已提交</div>
              <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                飞书机器人：{result?.feishu?.ok ? '✅ 已发送' : '❌ 失败'}
                {result?.feishu?.error && <span style={{ color: '#be123c' }}> — {result.feishu.error}</span>}
                <br />
                Linear issue：{result?.linear?.ok ? '✅ 已创建' : '❌ 失败'}
                {result?.linear?.error && <span style={{ color: '#be123c' }}> — {result.linear.error}</span>}
                {result?.imageUploads && result.imageUploads.length > 0 && (
                  <>
                    <br />
                    图片：
                    {result.imageUploads.filter(u => u.url).length}/{result.imageUploads.length} 张已上传
                    {result.imageUploads.some(u => u.error) && (
                      <details style={{ marginTop: 6 }}>
                        <summary style={{ cursor: 'pointer', fontSize: 11.5 }}>查看上传失败原因</summary>
                        <div style={{ marginTop: 4, padding: '6px 8px', background: '#fff5f5', borderRadius: 6, fontSize: 11, color: '#be123c' }}>
                          {result.imageUploads
                            .filter(u => u.error)
                            .map((u, i) => <div key={i}>{u.name}: {u.error}</div>)}
                        </div>
                      </details>
                    )}
                  </>
                )}
              </div>
              {result?.linear?.url && (
                <div style={{ marginTop: 10 }}>
                  <a href={result.linear.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)', fontSize: 12.5 }}>
                    查看 Linear issue →
                  </a>
                </div>
              )}
              <div style={{ marginTop: 12, fontSize: 11.5, color: 'var(--muted-2)' }}>
                谢谢你的反馈！
              </div>
            </div>
          ) : (
            <>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>
                问题或建议
              </label>
              <textarea
                ref={textareaRef}
                value={text}
                onChange={e => setText(e.target.value)}
                onPaste={handlePaste}
                placeholder="请描述你遇到的问题或建议，可粘贴/上传截图…"
                style={{
                  width: '100%', minHeight: 110, maxHeight: 220,
                  padding: '10px 12px', borderRadius: 8,
                  border: '1px solid var(--line-2)', outline: 'none',
                  fontFamily: 'inherit', fontSize: 13, lineHeight: 1.65,
                  resize: 'vertical', background: '#fcfcfe',
                  boxSizing: 'border-box',
                }}
                disabled={status === 'submitting'}
              />

              {/* 图片预览 */}
              {images.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                  {images.map(img => (
                    <div key={img.id} style={{
                      position: 'relative', width: 80, height: 80, borderRadius: 6,
                      overflow: 'hidden', border: '1px solid var(--line-2)',
                      background: '#f5f6fa',
                    }}>
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <button
                        onClick={() => removeImage(img.id)}
                        disabled={status === 'submitting'}
                        title="移除"
                        style={{
                          position: 'absolute', top: 2, right: 2,
                          width: 18, height: 18, borderRadius: '50%',
                          border: 'none', background: 'rgba(15,22,38,.7)', color: '#fff',
                          cursor: 'pointer', fontSize: 11, lineHeight: 1,
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        }}
                      >×</button>
                    </div>
                  ))}
                </div>
              )}

              {/* 上传按钮区 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 12 }}>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={status === 'submitting' || images.length >= MAX_IMAGES}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    padding: '6px 12px', borderRadius: 7,
                    border: '1px dashed var(--line-2)', background: '#fff',
                    color: 'var(--muted)', fontSize: 12, cursor: 'pointer',
                  }}
                >
                  <IconCopy size={12} /> 上传图片（{images.length}/{MAX_IMAGES}）
                </button>
                <span style={{ fontSize: 11, color: 'var(--muted-2)' }}>
                  支持 Cmd/Ctrl+V 粘贴
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={e => { handleFiles(e.target.files); e.target.value = '' }}
                />
              </div>

              {errorMsg && (
                <div style={{
                  marginTop: 10, padding: '8px 10px', borderRadius: 7,
                  background: '#fff5f5', border: '1px solid #fecdd3',
                  color: '#be123c', fontSize: 12,
                }}>
                  {errorMsg}
                </div>
              )}
            </>
          )}
        </div>

        {/* 底栏 */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8,
          padding: '10px 16px', borderTop: '1px solid var(--hairline)',
          background: '#fafbfd', flexShrink: 0,
        }}>
          {status === 'success' ? (
            <button
              onClick={onClose}
              style={{
                padding: '7px 16px', borderRadius: 8, border: 'none',
                background: 'var(--accent)', color: '#fff',
                fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
              }}
            >完成</button>
          ) : (
            <>
              <button
                onClick={onClose}
                disabled={status === 'submitting'}
                style={{
                  padding: '7px 14px', borderRadius: 8,
                  border: '1px solid var(--line-2)', background: '#fff',
                  color: 'var(--ink-2)', fontSize: 12.5, fontWeight: 500,
                  cursor: status === 'submitting' ? 'not-allowed' : 'pointer',
                  opacity: status === 'submitting' ? 0.5 : 1,
                }}
              >取消</button>
              <button
                onClick={submit}
                disabled={status === 'submitting' || !text.trim()}
                style={{
                  padding: '7px 18px', borderRadius: 8, border: 'none',
                  background: status === 'submitting' || !text.trim() ? '#aab2c2' : 'var(--accent)',
                  color: '#fff', fontSize: 12.5, fontWeight: 600,
                  cursor: status === 'submitting' || !text.trim() ? 'not-allowed' : 'pointer',
                }}
              >
                {status === 'submitting' ? '提交中…' : '提交'}
              </button>
            </>
          )}
        </div>

        {/* 图片说明小字 */}
        {status !== 'success' && (
          <div style={{ padding: '0 16px 10px', fontSize: 11, color: 'var(--muted-2)' }}>
            注：图片会上传到 Linear CDN 并嵌入 issue 描述；飞书消息内附图片链接
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
