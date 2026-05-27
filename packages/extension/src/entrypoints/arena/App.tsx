import React, { useEffect } from 'react'
import { useArenaStore, registerWebProvider } from '@model-arena/core'
import type { ModelInfo } from '@model-arena/core'
import { WEB_MODELS } from '@model-arena/core'
import { WebBridgeProvider } from '../../webbridge/WebBridgeProvider'
import PaneChat from '../../components/PaneChat'
import MiniComposer from '../../components/MiniComposer'
import { IconPlus, IconSettings, IconLayout, IconGlobe, IconKey } from '../../components/Icons'
import { initChromeStorage } from '../../chromeStorage'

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
  'gpt-5.5',
  'claude-sonnet-4-6',
  'gemini-3.1-pro-preview',
  'deepseek-v4-pro',
  'kimi-k2.6',
  'glm-5.1',
]

const LAYOUT_GRIDS: Record<number, { cols: number; rows: number }> = {
  1: { cols: 1, rows: 1 },
  2: { cols: 2, rows: 1 },
  4: { cols: 2, rows: 2 },
  6: { cols: 3, rows: 2 },
}

export default function NewTabApp() {
  const {
    panes, layout, setLayout,
    availableModels, refreshModels, settings,
    broadcast, stopAll, stopPane, retryPane, setPaneModel,
    newConversation, conversations, loadConversation, activeConversationId, deleteConversation,
  } = useArenaStore()

  useEffect(() => { initChromeStorage() }, [])
  useEffect(() => { refreshModels() }, [settings])

  const isWebMode = panes.length > 0 && panes.every(p => p.modelId.startsWith('web:'))

  const toggleMode = () => {
    if (isWebMode) {
      panes.forEach((pane, idx) => {
        setPaneModel(pane.id, DEFAULT_API_MODEL_IDS[idx % DEFAULT_API_MODEL_IDS.length])
      })
    } else {
      panes.forEach((pane, idx) => {
        setPaneModel(pane.id, WEB_MODEL_IDS[idx % WEB_MODEL_IDS.length])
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
        width: 200, flexShrink: 0,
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
            style={{
              display: 'flex', alignItems: 'center', gap: 7,
              width: '100%', padding: '8px 10px', borderRadius: 9,
              border: '1px solid var(--line-2)', background: '#fff',
              color: 'var(--ink-2)', fontSize: 12.5, fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <IconPlus size={13} /> 新对话
          </button>

          {/* Web直连 / API方式 切换 */}
          <button
            onClick={toggleMode}
            title={isWebMode ? '切换到 API Key 模式' : '切换到 Web 直连模式（无需 Key）'}
            style={{
              display: 'flex', alignItems: 'center', gap: 7,
              width: '100%', padding: '8px 10px', borderRadius: 9,
              border: '1px solid',
              borderColor: isWebMode ? '#86efac' : 'var(--line-2)',
              background: isWebMode ? '#dcfce7' : '#fff',
              color: isWebMode ? '#166534' : 'var(--ink-2)',
              fontSize: 12.5, fontWeight: 600,
              cursor: 'pointer', transition: 'all .15s',
            }}
          >
            {isWebMode ? <IconGlobe size={13} /> : <IconKey size={13} />}
            {isWebMode ? 'Web 直连' : 'API 方式'}
          </button>

          {/* 布局切换 */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 2,
            background: '#eef0f5', borderRadius: 10, padding: 3, marginTop: 2,
            opacity: activeConversationId ? 0.4 : 1,
            pointerEvents: activeConversationId ? 'none' : 'auto',
          }}>
            {([1, 2, 4, 6] as const).map(n => (
              <button
                key={n}
                title={['单列', '双列', '2×2', '2×3'][([1,2,4,6]).indexOf(n)]}
                onClick={() => setLayout(n)}
                style={{
                  flex: 1, height: 28, borderRadius: 7, border: 'none',
                  background: layout === n ? '#fff' : 'transparent',
                  color: layout === n ? 'var(--accent)' : 'var(--muted)',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: layout === n ? '0 1px 0 rgba(15,22,38,.04), 0 4px 10px -6px rgba(15,22,38,.18)' : 'none',
                  cursor: 'pointer',
                }}
              >
                <IconLayout cols={n === 6 ? 3 : n === 4 ? 2 : n} size={13} />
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
                style={{
                  flex: 1, minWidth: 0, textAlign: 'left',
                  padding: '7px 28px 7px 8px', borderRadius: 8, border: 'none',
                  background: conv.id === activeConversationId ? 'var(--accent-soft)' : 'transparent',
                  color: conv.id === activeConversationId ? 'var(--accent)' : 'var(--ink-2)',
                  fontSize: 12, fontWeight: conv.id === activeConversationId ? 600 : 400,
                  cursor: 'pointer',
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                }}
                title={conv.title}
              >
                {conv.title || '新对话'}
              </button>
              <button
                onClick={e => { e.stopPropagation(); deleteConversation(conv.id) }}
                title="删除"
                className="hist-del"
                style={{
                  position: 'absolute', right: 4,
                  width: 20, height: 20, borderRadius: 5, border: 'none',
                  background: 'transparent', color: 'var(--muted-2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', fontSize: 13, lineHeight: 1,
                  opacity: 0, transition: 'opacity .15s',
                }}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        {/* 左下角设置按钮 */}
        <div style={{ padding: '10px 10px 14px', borderTop: '1px solid var(--hairline)' }}>
          <button
            onClick={() => chrome.runtime.openOptionsPage()}
            style={{
              display: 'flex', alignItems: 'center', gap: 7,
              width: '100%', padding: '8px 10px', borderRadius: 9,
              border: '1px solid var(--line-2)', background: '#fff',
              color: 'var(--muted)', fontSize: 12.5, fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <IconSettings size={14} /> 配置 Key
          </button>
        </div>
      </aside>

      {/* 右侧主内容区 */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* 模型面板网格 */}
        <div style={{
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
              onChangeModel={mid => setPaneModel(pane.id, mid)}
              onStop={() => stopPane(pane.id)}
              onRetry={() => retryPane(pane.id)}
            />
          ))}
        </div>

        <MiniComposer
          paneCount={panes.length}
          streaming={streaming}
          onSend={broadcast}
          onStopAll={stopAll}
        />
      </div>
    </div>
  )
}

function BrandLogo() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{
        width: 24, height: 24, borderRadius: 7,
        background: 'linear-gradient(140deg,#2f5bff,#7a3dff)',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        color: '#fff', fontWeight: 800, fontSize: 13, flexShrink: 0,
      }}>M</span>
      <span style={{ fontWeight: 800, fontSize: 16, color: 'var(--ink)', letterSpacing: -0.2 }}>ModelArena</span>
    </div>
  )
}
