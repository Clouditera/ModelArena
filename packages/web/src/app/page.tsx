'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useArenaStore } from '@model-arena/core'
import type { ModelInfo, AppSettings } from '@model-arena/core'
import {
  PaneChat, MiniComposer, SummaryModal, SummaryFloatingButton,
  FeedbackModal, Tooltip, AuthModal, UserMenu,
  IconPlus, IconLayout, IconKey,
} from '@model-arena/shared-ui'
import { installRelayProxy } from '@/lib/relayProxy'
import { webRuntime } from '@/lib/runtime'

installRelayProxy()

function isModelConfigured(model: ModelInfo, settings: AppSettings): boolean {
  if (model.id.startsWith('web:')) return false
  const mode = settings.keyMode ?? 'direct'
  if (mode === 'direct') return model.available !== false
  if (settings.relayKeyMode === 'per-vendor') return true
  const stations = settings.relayStations ?? []
  if (stations.some(s => s.defaultModels?.includes(model.id) && s.apiKey)) return true
  if (stations.some(s => !s.defaultModels?.length && s.apiKey)) return true
  return false
}

const LAYOUT_GRIDS: Record<number, { cols: number; rows: number }> = {
  1: { cols: 1, rows: 1 },
  2: { cols: 2, rows: 1 },
  3: { cols: 3, rows: 1 },
  4: { cols: 2, rows: 2 },
  6: { cols: 3, rows: 2 },
}

const DEFAULT_API_MODEL_IDS = [
  'gpt-5.4',
  'claude-sonnet-4-6',
  'gemini-2.5-pro',
  'deepseek-v4-pro',
  'kimi-k2.6',
  'glm-5.1',
]

export default function HomePage() {
  const {
    panes, layout, setLayout, setPaneModel,
    availableModels, refreshModels, settings,
    broadcast, stopAll, stopPane, retryPane, sendToPane,
    newConversation, conversations, loadConversation, activeConversationId, deleteConversation,
  } = useArenaStore()

  const [summaryOpen, setSummaryOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)

  useEffect(() => { refreshModels() }, [settings])

  // Web 端不支持 Web 直连：若 pane 里出现 web:xxx（历史 localStorage 遗留），强制切回 API 模型
  useEffect(() => {
    panes.forEach((pane, idx) => {
      if (pane.modelId.startsWith('web:')) {
        setPaneModel(pane.id, DEFAULT_API_MODEL_IDS[idx % DEFAULT_API_MODEL_IDS.length])
      }
    })
  }, [panes, setPaneModel])

  const grid = LAYOUT_GRIDS[layout] ?? LAYOUT_GRIDS[2]
  const streaming = panes.some(p => p.status === 'streaming')

  const findModel = (modelId: string): ModelInfo =>
    availableModels.find(m => m.id === modelId) ?? {
      id: modelId, name: modelId, provider: 'openai' as const,
      vendor: '?', tag: '未配置', ctx: '-', color: '#aaa', glyph: '?',
    }

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', background: 'var(--bg)', overflow: 'hidden' }}>
      {/* 左侧边栏 */}
      <aside style={{
        width: 224, flexShrink: 0,
        display: 'flex', flexDirection: 'column',
        background: 'rgba(255,255,255,.85)', backdropFilter: 'blur(8px)',
        borderRight: '1px solid var(--line)',
      }}>
        <div style={{ padding: '14px 14px 10px' }}>
          <BrandLogo />
        </div>

        <div style={{ padding: '0 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <button
            onClick={newConversation}
            className="sidebar-btn"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
              width: '100%', padding: '8px 10px', borderRadius: 9,
              border: '1px solid var(--line-2)', background: '#fff',
              color: 'var(--ink-2)', fontSize: 12.5, fontWeight: 600,
              cursor: 'pointer', transition: 'all .15s',
            }}
          >
            <IconPlus size={13} /> 新对话
          </button>

          {/* 布局切换 */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 2,
            background: '#eef0f5', borderRadius: 10, padding: 3,
            opacity: activeConversationId ? 0.4 : 1,
            pointerEvents: activeConversationId ? 'none' : 'auto',
          }}>
            {([1, 2, 3, 4, 6] as const).map(n => (
              <button
                key={n}
                onClick={() => setLayout(n)}
                data-active={layout === n ? 'true' : 'false'}
                className="layout-btn"
                style={{
                  flex: 1, height: 28, borderRadius: 7, border: 'none',
                  background: layout === n ? '#fff' : 'transparent',
                  color: layout === n ? 'var(--accent)' : 'var(--muted)',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: layout === n ? '0 1px 0 rgba(15,22,38,.04), 0 4px 10px -6px rgba(15,22,38,.18)' : 'none',
                  cursor: 'pointer', transition: 'all .15s',
                }}
              >
                <IconLayout cols={n === 6 ? 3 : n === 4 ? 2 : n} rows={n >= 4 ? 2 : 1} size={13} />
              </button>
            ))}
          </div>
        </div>

        {/* 历史对话列表 */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 10px 0', marginTop: 8 }}>
          {conversations.length > 0 && (
            <div style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--muted-2)', padding: '0 4px 6px', textTransform: 'uppercase', letterSpacing: 0.4 }}>
              历史对话
            </div>
          )}
          {conversations.map(conv => (
            <div
              key={conv.id}
              style={{ position: 'relative', display: 'flex', alignItems: 'center', marginBottom: 2 }}
              className="hist-item"
            >
              <button
                onClick={() => loadConversation(conv.id)}
                className="hist-btn"
                data-active={conv.id === activeConversationId ? 'true' : 'false'}
                style={{
                  flex: 1, minWidth: 0, textAlign: 'left',
                  padding: '7px 28px 7px 8px', borderRadius: 8, border: 'none',
                  background: conv.id === activeConversationId ? 'var(--accent-soft)' : 'transparent',
                  color: conv.id === activeConversationId ? 'var(--accent)' : 'var(--ink-2)',
                  fontSize: 12, fontWeight: conv.id === activeConversationId ? 600 : 400,
                  cursor: 'pointer',
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  transition: 'background .15s, color .15s',
                }}
              >
                {conv.title || '新对话'}
              </button>
              <Tooltip label="删除" placement="top" style={{ position: 'absolute', right: 4 }}>
                <button
                  onClick={e => { e.stopPropagation(); deleteConversation(conv.id) }}
                  className="hist-del"
                  style={{
                    width: 20, height: 20, borderRadius: 5, border: 'none',
                    background: 'transparent', color: 'var(--muted-2)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', fontSize: 13, lineHeight: 1,
                    opacity: 0, transition: 'opacity .15s',
                  }}
                >
                  ×
                </button>
              </Tooltip>
            </div>
          ))}
        </div>

        {/* 左下角：登录 · 反馈 · 配置（并排图标） */}
        <div style={{ padding: '10px 10px 14px', borderTop: '1px solid var(--hairline)', display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
          <UserMenu runtime={webRuntime} onOpenAuth={() => setAuthOpen(true)} />
          <Tooltip label="反馈" placement="top">
            <button
              onClick={() => setFeedbackOpen(true)}
              aria-label="反馈"
              className="sidebar-btn"
              style={{
                width: 36, height: 36, borderRadius: 9,
                border: '1px solid var(--line-2)', background: '#fff',
                color: 'var(--muted)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', transition: 'all .15s',
                flexShrink: 0, padding: 0,
              }}
            >
              <img src={webRuntime.feedbackIcon} alt="" style={{ width: 16, height: 16 }} />
            </button>
          </Tooltip>
          <Tooltip label="配置" placement="top">
            <Link
              href="/settings"
              aria-label="配置"
              className="sidebar-btn"
              style={{
                width: 36, height: 36, borderRadius: 9,
                border: '1px solid var(--line-2)', background: '#fff',
                color: 'var(--muted)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', transition: 'all .15s',
                textDecoration: 'none',
                flexShrink: 0,
              }}
            >
              <IconKey size={16} />
            </Link>
          </Tooltip>
        </div>
      </aside>

      {/* 右侧主内容区 */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{
          position: 'relative',
          flex: 1, minHeight: 0,
          display: 'grid', gap: 12, padding: '14px 18px 4px',
          gridTemplateColumns: `repeat(${grid.cols}, minmax(0,1fr))`,
          gridTemplateRows: `repeat(${grid.rows}, minmax(0,1fr))`,
        }}>
          {panes.map(pane => (
            <PaneChat
              key={pane.id}
              pane={pane}
              model={findModel(pane.modelId)}
              availableModels={availableModels.filter(m => m.provider !== 'web').map(m => ({ ...m, available: true }))}
              configured={isModelConfigured(findModel(pane.modelId), settings)}
              onChangeModel={mid => setPaneModel(pane.id, mid)}
              onStop={() => stopPane(pane.id)}
              onRetry={() => retryPane(pane.id)}
              onSendToPane={(text) => sendToPane(pane.id, text)}
              modelIconMap={webRuntime.modelIconMap}
            />
          ))}
          <SummaryFloatingButton
            onClick={() => setSummaryOpen(true)}
            active={summaryOpen}
            busy={streaming}
            icons={webRuntime.summaryIcons!}
          />
        </div>

        <MiniComposer
          paneCount={panes.length}
          streaming={streaming}
          onSend={broadcast}
          onStopAll={stopAll}
        />
      </div>

      <SummaryModal
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        panes={panes}
        findModel={findModel}
        runtime={webRuntime}
      />

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        runtime={webRuntime}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        runtime={webRuntime}
      />
    </div>
  )
}

function BrandLogo() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <img src="/icons/icon-24.svg" alt="ModelArena" style={{ width: 24, height: 24, flexShrink: 0 }} />
      <span style={{ fontWeight: 800, fontSize: 16, color: 'var(--ink)', letterSpacing: -0.2 }}>ModelArena</span>
    </div>
  )
}
