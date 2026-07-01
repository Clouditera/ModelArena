import React, { CSSProperties, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { IconCopy, IconCheck } from './Icons'

interface Props {
  text: string
  /** 基础字号，会驱动 h1~h4 的相对字号 */
  fontSize?: number
  lineHeight?: number
  color?: string
  className?: string
  style?: CSSProperties
}

/**
 * remark 插件：关闭 micromark 的 codeIndented 构造，
 * 让 4+ 空格缩进的行不再被识别为代码块（只保留三反引号围栏块）。
 */
function remarkDisableIndentedCode(this: any) {
  const data = this.data()
  const list = data.micromarkExtensions || (data.micromarkExtensions = [])
  list.push({ disable: { null: ['codeIndented'] } })
}

/**
 * 统一的 Markdown 渲染组件：标题/段落/列表/加粗/表格/代码块 + inline code
 * SummaryModal 与 PaneChat 的助手回复都使用它。
 */
export default function MarkdownContent({
  text,
  fontSize = 13.5,
  lineHeight = 1.75,
  color = 'var(--ink-2)',
  className,
  style,
}: Props) {
  const scale = fontSize / 13.5
  const h1 = Math.round(19 * scale * 10) / 10
  const h2 = Math.round(17 * scale * 10) / 10
  const h3 = Math.round(15.5 * scale * 10) / 10
  const h4 = Math.round(14.5 * scale * 10) / 10

  return (
    <div className={className} style={{ fontSize, lineHeight, color, wordBreak: 'break-word', ...style }}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkDisableIndentedCode]}
        components={{
          h1: ({ children }) => <div style={{ fontSize: h1, fontWeight: 700, margin: '14px 0 8px', color: 'var(--ink)' }}>{children}</div>,
          h2: ({ children }) => <div style={{ fontSize: h2, fontWeight: 700, margin: '12px 0 6px', color: 'var(--ink)' }}>{children}</div>,
          h3: ({ children }) => <div style={{ fontSize: h3, fontWeight: 700, margin: '10px 0 4px', color: 'var(--ink)' }}>{children}</div>,
          h4: ({ children }) => <div style={{ fontSize: h4, fontWeight: 700, margin: '8px 0 4px', color: 'var(--ink)' }}>{children}</div>,
          p:  ({ children }) => <p style={{ margin: '4px 0' }}>{children}</p>,
          ul: ({ children }) => <ul style={{ margin: '4px 0', paddingLeft: 20 }}>{children}</ul>,
          ol: ({ children }) => <ol style={{ margin: '4px 0', paddingLeft: 20 }}>{children}</ol>,
          li: ({ children }) => <li style={{ margin: '2px 0' }}>{children}</li>,
          strong: ({ children }) => <strong style={{ fontWeight: 700, color: 'var(--ink)' }}>{children}</strong>,
          em: ({ children }) => <em style={{ fontStyle: 'italic' }}>{children}</em>,
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', textDecoration: 'underline' }}>
              {children}
            </a>
          ),
          blockquote: ({ children }) => (
            <blockquote style={{
              margin: '6px 0', padding: '4px 10px',
              borderLeft: '3px solid var(--line)', color: 'var(--muted)',
              background: 'rgba(15,22,38,.03)', borderRadius: '0 6px 6px 0',
            }}>{children}</blockquote>
          ),
          hr: () => <hr style={{ border: 'none', borderTop: '1px solid var(--hairline)', margin: '10px 0' }} />,
          table: ({ children }) => (
            <div style={{ overflowX: 'auto', margin: '6px 0' }}>
              <table style={{
                borderCollapse: 'collapse', fontSize: fontSize - 1,
                width: '100%',
              }}>{children}</table>
            </div>
          ),
          thead: ({ children }) => <thead style={{ background: '#f5f6fa' }}>{children}</thead>,
          th: ({ children }) => (
            <th style={{
              border: '1px solid var(--line-2)', padding: '4px 8px',
              fontWeight: 700, color: 'var(--ink)', textAlign: 'left',
            }}>{children}</th>
          ),
          td: ({ children }) => (
            <td style={{ border: '1px solid var(--line-2)', padding: '4px 8px' }}>
              {children}
            </td>
          ),
          code: ({ children }: any) => {
            // react-markdown v9 已移除 inline 属性，这里统一把内联反引号视为普通文本。
            // 真正的围栏代码块（``` ... ```）由下方的 pre 组件渲染为 CodeBlock。
            return <>{children}</>
          },
          pre: ({ children }: any) => {
            // 找到内部的 <code> 子元素，提取语言和原始文本，渲染为深色代码块
            const codeChild = React.Children.toArray(children).find(
              (c: any) => c && typeof c === 'object' && (c as any).type === 'code',
            ) as any
            if (!codeChild) return <>{children}</>
            const className = codeChild.props?.className ?? ''
            const raw = String(codeChild.props?.children ?? '').replace(/\n$/, '')
            const lang = /language-([\w-]+)/.exec(className)?.[1]
            return <CodeBlock code={raw} lang={lang} fontSize={fontSize - 1.5} />
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}

function CodeBlock({ code, lang, fontSize }: { code: string; lang?: string; fontSize: number }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = code
      ta.style.cssText = 'position:fixed;left:-9999px;top:0'
      document.body.appendChild(ta)
      ta.select()
      try { document.execCommand('copy') } catch { /* ignore */ }
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div style={{
      position: 'relative',
      margin: '6px 0', borderRadius: 8,
      border: '1px solid var(--line-2)',
      background: '#0f1626',
      color: '#e6e8ef',
      overflow: 'hidden',
    }}>
      {(lang || true) && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '4px 8px 4px 10px',
          background: 'rgba(255,255,255,.04)',
          borderBottom: '1px solid rgba(255,255,255,.06)',
          fontSize: 10.5, fontFamily: 'var(--font-mono)',
          color: 'rgba(230,232,239,.6)',
        }}>
          <span>{lang ?? 'code'}</span>
          <button
            onClick={copy}
            aria-label="复制代码"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 3,
              padding: '2px 6px', borderRadius: 5,
              border: 'none', background: 'transparent',
              color: copied ? '#63d38a' : 'rgba(230,232,239,.75)',
              cursor: 'pointer', fontSize: 10.5,
              transition: 'color .15s ease',
            }}
          >
            {copied ? <IconCheck size={11} /> : <IconCopy size={11} />}
            <span>{copied ? '已复制' : '复制'}</span>
          </button>
        </div>
      )}
      <pre style={{
        margin: 0, padding: '8px 10px',
        overflowX: 'auto',
        fontFamily: 'var(--font-mono)',
        fontSize,
        lineHeight: 1.55,
        whiteSpace: 'pre',
      }}>
        <code>{code}</code>
      </pre>
    </div>
  )
}
