import React, { useEffect, useState } from 'react'
import { useArenaStore, registerWebProvider } from '@model-arena/core'
import type { ModelInfo, AppSettings } from '@model-arena/core'
import { WEB_MODELS } from '@model-arena/core'
import { WebBridgeProvider } from '../../webbridge/WebBridgeProvider'
import icon24 from '../../../public/icons/icon-24.svg'
import {
  PaneChat, MiniComposer, SettingsPage, SummaryModal, SummaryFloatingButton,
  FeedbackModal, Tooltip, AuthModal, UserMenu,
  IconPlus, IconLayout, IconGlobe, IconKey,
} from '@model-arena/shared-ui'
import { initChromeStorage } from '../../chromeStorage'
import { extensionRuntime } from '../../runtime'

registerWebProvider(new WebBridgeProvider())

const WEB_MODEL_ORIGINS: Record<string, string> = {
  'web:chatgpt':  'https://chatgpt.com/',
  'web:claude':   'https://claude.ai/',
  'web:gemini':   'https://gemini.google.com/',
  'web:glm':      'https://chatglm.cn/',
  'web:kimi':     'https://www.kimi.com/',
  'web:qwen':     'https://chat.qwen.ai/',
}

async function ensureWebPermissions(modelIds: string[]): Promise<boolean> {
  const origins = [...new Set(
    modelIds.filter(id => id.startsWith('web:')).map(id => WEB_MODEL_ORIGINS[id]).filter(Boolean)
  )]
  if (!origins.length) return true
  try {
    const already = await chrome.permissions.contains({ origins })
    if (already) return true
    return chrome.permissions.request({ origins })
  } catch {
    return true
  }
}

const WEB_MODEL_IDS = WEB_MODELS.filter(m => m.available !== false).map(m => m.id)

const DEFAULT_API_MODEL_IDS = [
  'gpt-5.4',
  'claude-sonnet-4-6',
  'gemini-2.5-pro',
  'deepseek-v4-pro',
  'kimi-k2.6',
  'glm-5.1',
]

// 判断模型是否已配置可路由（不依赖错误消息，在发消息前就能反映状态）
function isModelConfigured(model: ModelInfo, settings: AppSettings): boolean {
  if (model.id.startsWith('web:')) return true
  const mode = settings.keyMode ?? 'direct'
  if (mode === 'direct') return model.available !== false  // 直连：依据是否配置了对应 vendor 的 Key
  if (settings.relayKeyMode === 'per-vendor') return true  // 按厂商模式不做细化判断
  const stations = settings.relayStations ?? []
  // 模型在某个渠道的 defaultModels 中，且该渠道有 key
  if (stations.some(s => s.defaultModels?.includes(model.id) && s.apiKey)) return true
  // 存在 catch-all 渠道（无 defaultModels）且有 key
  if (stations.some(s => !s.defaultModels?.length && s.apiKey)) return true
  return false
}

const LAYOUT_GRIDS: Record<number, { cols: number; rows: number }> = {  1: { cols: 1, rows: 1 },
  2: { cols: 2, rows: 1 },
  3: { cols: 3, rows: 1 },
  4: { cols: 2, rows: 2 },
  6: { cols: 3, rows: 2 },
}

export default function NewTabApp() {
  const {
    panes, layout, setLayout,
    availableModels, refreshModels, settings,
    broadcast, stopAll, stopPane, retryPane, setPaneModel, sendToPane,
    newConversation, conversations, loadConversation, activeConversationId, deleteConversation,
  } = useArenaStore()

  const [view, setView] = useState<'arena' | 'settings'>('arena')
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)

  useEffect(() => { initChromeStorage() }, [])
  useEffect(() => { refreshModels() }, [settings])

  if (view === 'settings') {
    return <SettingsPage onBack={() => setView('arena')} runtime={extensionRuntime} />
  }

  const isWebMode = panes.length > 0 && panes.every(p => p.modelId.startsWith('web:'))

  const toggleMode = () => {
    newConversation()
    if (isWebMode) {
      panes.forEach((pane, idx) => {
        setPaneModel(pane.id, DEFAULT_API_MODEL_IDS[idx % DEFAULT_API_MODEL_IDS.length])
      })
    } else {
      const allWebIds = WEB_MODELS.map(m => m.id)
      panes.forEach((pane, idx) => {
        setPaneModel(pane.id, allWebIds[idx % allWebIds.length])
      })
    }
  }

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
        {/* Logo */}
        <div style={{ padding: '14px 14px 10px' }}>
          <BrandLogo />
        </div>

        <div style={{ padding: '0 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {/* 新对话 */}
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

          {/* Web直连 / API Key 模式切换（两按钮组） */}
          <div style={{
            display: 'flex', gap: 5, padding: 4,
            border: '1px solid var(--line-2)', borderRadius: 11,
            background: '#f5f6fa',
          }}>
            <button
              onClick={() => !isWebMode && toggleMode()}
              className="mode-btn"
              data-active={isWebMode ? 'true' : 'false'}
              style={{
                flex: 1, padding: '7px 4px', borderRadius: 7,
                border: isWebMode ? '1px solid #2f5bff' : '1px solid transparent',
                background: isWebMode ? 'rgba(47,91,255,.10)' : 'transparent',
                color: isWebMode ? '#2f5bff' : 'var(--muted)',
                fontSize: 12.5, fontWeight: 600,
                cursor: isWebMode ? 'default' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                transition: 'all .15s',
              }}
            >
              <IconGlobe size={13} /> Web 直连
            </button>
            <button
              onClick={() => isWebMode && toggleMode()}
              className="mode-btn"
              data-active={!isWebMode ? 'true' : 'false'}
              style={{
                flex: 1, padding: '7px 4px', borderRadius: 7,
                border: !isWebMode ? '1px solid #2f5bff' : '1px solid transparent',
                background: !isWebMode ? 'rgba(47,91,255,.10)' : 'transparent',
                color: !isWebMode ? '#2f5bff' : 'var(--muted)',
                fontSize: 12.5, fontWeight: 600,
                cursor: !isWebMode ? 'default' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                transition: 'all .15s',
              }}
            >
              <IconKey size={13} /> API Key
            </button>
          </div>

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
          <UserMenu runtime={extensionRuntime} onOpenAuth={() => setAuthOpen(true)} />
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
              <img src={extensionRuntime.feedbackIcon} alt="" style={{ width: 16, height: 16 }} />
            </button>
          </Tooltip>
          <Tooltip label="配置" placement="top">
            <button
              onClick={() => setView('settings')}
              aria-label="配置"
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
              <IconKey size={16} />
            </button>
          </Tooltip>
        </div>
      </aside>

      {/* 右侧主内容区 */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* 模型面板网格 */}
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
              availableModels={isWebMode ? WEB_MODELS : availableModels.filter(m => m.provider !== 'web').map(m => ({ ...m, available: true }))}
              configured={isModelConfigured(findModel(pane.modelId), settings)}
              onChangeModel={mid => setPaneModel(pane.id, mid)}
              onStop={() => stopPane(pane.id)}
              onRetry={() => retryPane(pane.id)}
              onSendToPane={(text) => sendToPane(pane.id, text)}
              modelIconMap={extensionRuntime.modelIconMap}
            />
          ))}
          <SummaryFloatingButton
            onClick={() => setSummaryOpen(true)}
            active={summaryOpen}
            busy={streaming}
            icons={extensionRuntime.summaryIcons!}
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
        runtime={extensionRuntime}
      />

      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        runtime={extensionRuntime}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        runtime={extensionRuntime}
      />
    </div>
  )
}

function BrandLogo() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <img src={icon24} alt="ModelArena" style={{ width: 24, height: 24, flexShrink: 0 }} />
      <span style={{ fontWeight: 800, fontSize: 16, color: 'var(--ink)', letterSpacing: -0.2 }}>ModelArena</span>
    </div>
  )
}
