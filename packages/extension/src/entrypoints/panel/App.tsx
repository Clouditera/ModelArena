import React, { useEffect, useState } from 'react'
import { useArenaStore, registerWebProvider } from '@model-arena/core'
import type { ModelInfo } from '@model-arena/core'
import { WebBridgeProvider } from '../../webbridge/WebBridgeProvider'
import PaneChat from '../../components/PaneChat'
import MiniComposer from '../../components/MiniComposer'
import { initChromeStorage } from '../../chromeStorage'

registerWebProvider(new WebBridgeProvider())
import { IconPlus, IconSettings, IconLayout } from '../../components/Icons'

// Side Panel 最多支持 2 模型（空间限制）
const MAX_PANES = 2

export default function SidePanelApp() {
  const {
    panes, layout, setLayout,
    availableModels, refreshModels, settings,
    broadcast, stopAll, stopPane, retryPane, setPaneModel,
    newConversation,
  } = useArenaStore()

  useEffect(() => { initChromeStorage() }, [])
  useEffect(() => { refreshModels() }, [settings])

  const streaming = panes.some(p => p.status === 'streaming')
  const activePanes = panes.slice(0, MAX_PANES)

  const findModel = (modelId: string): ModelInfo =>
    availableModels.find(m => m.id === modelId) ?? {
      id: modelId, name: modelId, provider: 'openai' as const,
      vendor: '?', tag: '未配置', ctx: '-', color: '#aaa', glyph: '?',
    }

  const panelCount = activePanes.length === 2 ? 2 : 1

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg)' }}>
      {/* 顶栏 */}
      <header style={{
        height: 48, flexShrink: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 14px',
        background: 'rgba(255,255,255,.85)', backdropFilter: 'blur(8px)',
        borderBottom: '1px solid var(--line)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <BrandDot />
          <span style={{ fontWeight: 800, fontSize: 14, color: 'var(--ink)' }}>ModelArena</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* 布局切换：1或2列 */}
          {[1, 2].map(n => (
            <button
              key={n}
              title={n === 1 ? '单列' : '双列'}
              onClick={() => setLayout(n as 1 | 2)}
              style={{
                width: 28, height: 28, borderRadius: 7, border: 'none',
                background: panelCount === n ? 'var(--accent-soft)' : 'transparent',
                color: panelCount === n ? 'var(--accent)' : 'var(--muted)',
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <IconLayout cols={n} size={13} />
            </button>
          ))}
          <button
            title="新对话"
            onClick={newConversation}
            style={{
              width: 28, height: 28, borderRadius: 7, border: 'none',
              background: 'transparent', color: 'var(--muted)',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <IconPlus size={15} />
          </button>
          {/* 设置：在新标签页打开扩展设置 */}
          <button
            title="设置"
            onClick={() => chrome.runtime.openOptionsPage()}
            style={{
              width: 28, height: 28, borderRadius: 7, border: 'none',
              background: 'transparent', color: 'var(--muted)',
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <IconSettings size={15} />
          </button>
        </div>
      </header>

      {/* 模型面板区 */}
      <div style={{
        flex: 1, minHeight: 0,
        display: 'grid',
        gridTemplateColumns: panelCount === 2 ? '1fr 1fr' : '1fr',
        gap: 6, padding: '8px 8px 4px',
      }}>
        {activePanes.map(pane => (
          <PaneChat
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

      <MiniComposer
        paneCount={activePanes.length}
        streaming={streaming}
        onSend={broadcast}
        onStopAll={stopAll}
      />
    </div>
  )
}

function BrandDot() {
  return (
    <span style={{
      width: 20, height: 20, borderRadius: 6,
      background: 'linear-gradient(140deg,#2f5bff,#7a3dff)',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontWeight: 800, fontSize: 11, flexShrink: 0,
    }}>M</span>
  )
}
