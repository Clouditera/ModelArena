'use client'

import { useEffect, useState } from 'react'
import { useArenaStore, registerWebProvider } from '@model-arena/core'
import type { ModelInfo } from '@model-arena/core'
import { WEB_MODELS } from '@model-arena/core'
import Sidebar from '@/components/chat/Sidebar'
import ModelPane from '@/components/chat/ModelPane'
import Composer from '@/components/chat/Composer'
import { IconSearch, IconGlobe, IconKey } from '@/components/ui/Icons'
import { WebDirectProvider } from '@/lib/WebDirectProvider'

registerWebProvider(
  new WebDirectProvider(() => useArenaStore.getState().settings.webCookies ?? {})
)

const WEB_MODEL_IDS = WEB_MODELS.map(m => m.id)

const DEFAULT_API_MODEL_IDS = [
  'gpt-4o',
  'claude-sonnet-4-6',
  'deepseek-chat',
  'qwen-max',
  'moonshot-v1-32k',
  'glm-4',
]

const LAYOUT_GRIDS: Record<number, { cols: number; rows: number }> = {
  1: { cols: 1, rows: 1 },
  2: { cols: 2, rows: 1 },
  4: { cols: 2, rows: 2 },
  6: { cols: 3, rows: 2 },
}

// 演示用历史记录（待接入 IndexedDB）
const DEMO_HISTORY = [
  { id: 'h1', group: '今天', title: '多模型需求解析' },
  { id: 'h2', group: '今天', title: '代码重构方案对比' },
  { id: 'h3', group: '昨天', title: 'DeepSeek vs Claude 翻译对照' },
]

export default function HomePage() {
  const {
    panes, layout, setLayout, setPaneModel,
    availableModels, refreshModels, settings,
    broadcast, stopAll, stopPane, retryPane,
    newConversation, activeConversationId,
  } = useArenaStore()

  const [collapsed, setCollapsed] = useState(false)
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null)

  useEffect(() => {
    refreshModels()
  }, [settings])

  // 判断当前是否为 Web 直连模式（所有面板都是 web:* 模型）
  const isWebMode = panes.length > 0 && panes.every(p => p.modelId.startsWith('web:'))

  const toggleMode = () => {
    if (isWebMode) {
      // 切换到 API 模式：每个面板换回对应的 API 模型
      panes.forEach((pane, idx) => {
        setPaneModel(pane.id, DEFAULT_API_MODEL_IDS[idx % DEFAULT_API_MODEL_IDS.length])
      })
    } else {
      // 切换到 Web 直连模式：每个面板换成对应的 Web 模型
      panes.forEach((pane, idx) => {
        setPaneModel(pane.id, WEB_MODEL_IDS[idx % WEB_MODEL_IDS.length])
      })
    }
  }

  const grid = LAYOUT_GRIDS[layout]
  const streaming = panes.some(p => p.status === 'streaming')

  // 找到面板对应的 ModelInfo，找不到时给一个占位
  const findModel = (modelId: string): ModelInfo =>
    availableModels.find(m => m.id === modelId) ?? {
      id: modelId,
      name: modelId,
      provider: 'openai' as const,
      vendor: '未知',
      tag: '未配置',
      ctx: '-',
      color: '#aaa',
      glyph: '?',
    }

  return (
    <div style={{ display: 'flex', height: '100vh', width: '100vw', overflow: 'hidden' }}>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(c => !c)}
        layout={layout}
        onLayoutChange={setLayout}
        history={DEMO_HISTORY}
        activeHistoryId={activeHistoryId}
        onHistoryClick={id => setActiveHistoryId(id)}
        onNewChat={newConversation}
      />

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, position: 'relative' }}>
        {/* 顶栏 */}
        <header style={{
          height: 56, flexShrink: 0,
          padding: '0 24px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: '1px solid var(--line)',
          background: 'rgba(255,255,255,.6)', backdropFilter: 'blur(8px)',
        }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)', boxShadow: '0 0 0 4px rgba(47,91,255,.12)' }} />
            新的多模型对话
            <span style={{ color: 'var(--muted)', fontWeight: 500, fontSize: 12.5 }}>
              · {panes.length} 路并行 · 同一 prompt
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {/* Web 直连 / API Key 切换 */}
            <button
              onClick={toggleMode}
              title={isWebMode ? '切换到 API Key 模式' : '切换到 Web 直连模式（免 Key）'}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '5px 11px', borderRadius: 999, fontSize: 12, fontWeight: 600,
                border: '1px solid',
                borderColor: isWebMode ? '#86efac' : 'var(--line-2)',
                background: isWebMode ? '#dcfce7' : '#fff',
                color: isWebMode ? '#166534' : 'var(--ink-2)',
                transition: 'all .15s',
              }}
            >
              {isWebMode ? <IconGlobe /> : <IconKey />}
              {isWebMode ? 'Web 直连' : 'API Key'}
            </button>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '6px 12px', borderRadius: 10, border: '1px solid var(--line-2)',
              background: '#fff', color: 'var(--muted)', fontSize: 12.5, fontWeight: 500,
              minWidth: 200,
            }}>
              <IconSearch />
              <span>搜索对话…</span>
              <span style={{ marginLeft: 'auto', padding: '1px 6px', borderRadius: 5, background: '#eef0f5', fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>⌘K</span>
            </div>
            <TopPill>导出</TopPill>
            <TopPill dark>汇总输出</TopPill>
          </div>
        </header>

        {/* 模型面板网格 */}
        <div style={{
          flex: 1, minHeight: 0, padding: '18px 24px 6px',
          display: 'grid', gap: 14,
          gridTemplateColumns: `repeat(${grid.cols}, minmax(0,1fr))`,
          gridTemplateRows: `repeat(${grid.rows}, minmax(0,1fr))`,
        }}>
          {panes.map(pane => (
            <ModelPane
              key={pane.id}
              pane={pane}
              model={findModel(pane.modelId)}
              availableModels={availableModels}
              onChangeModel={mid => setPaneModel(pane.id, mid)}
              onStop={() => stopPane(pane.id)}
              onRetry={() => retryPane(pane.id)}
            />
          ))}
        </div>

        <Composer
          paneCount={panes.length}
          streaming={streaming}
          onSend={broadcast}
          onStopAll={stopAll}
        />
      </main>
    </div>
  )
}

function TopPill({ children, dark }: { children: React.ReactNode; dark?: boolean }) {  return (
    <button style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '5px 11px', borderRadius: 999, fontSize: 12, fontWeight: 600,
      background: dark ? 'var(--ink)' : '#fff',
      border: dark ? 'none' : '1px solid var(--line-2)',
      color: dark ? '#fff' : 'var(--ink-2)',
    }}>
      {children}
    </button>
  )
}
