'use client'

import Link from 'next/link'
import {
  IconPlus, IconCollapse, IconExpand, IconSettings,
  IconLayout1, IconLayout2, IconLayout4, IconLayout6,
} from '@/components/ui/Icons'

interface HistoryItem {
  id: string
  group: string
  title: string
}

interface Props {
  collapsed: boolean
  onToggleCollapse: () => void
  layout: 1 | 2 | 4 | 6
  onLayoutChange: (n: 1 | 2 | 4 | 6) => void
  history: HistoryItem[]
  activeHistoryId: string | null
  onHistoryClick: (id: string) => void
  onNewChat: () => void
}

const LAYOUTS = [
  { n: 1 as const, Icon: IconLayout1, label: '单栏' },
  { n: 2 as const, Icon: IconLayout2, label: '双栏' },
  { n: 4 as const, Icon: IconLayout4, label: '2×2' },
  { n: 6 as const, Icon: IconLayout6, label: '2×3' },
]

export default function Sidebar({
  collapsed, onToggleCollapse,
  layout, onLayoutChange,
  history, activeHistoryId, onHistoryClick,
  onNewChat,
}: Props) {
  const groups = history.reduce<Record<string, HistoryItem[]>>((acc, h) => {
    ;(acc[h.group] ??= []).push(h)
    return acc
  }, {})

  return (
    <aside style={{
      width: collapsed ? 68 : 268,
      flexShrink: 0,
      height: '100%',
      background: '#fafbfd',
      borderRight: '1px solid var(--line)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'width .25s cubic-bezier(.2,.7,.2,1)',
    }}>
      {/* 顶部品牌 + 折叠按钮 */}
      <div style={{ padding: '18px 18px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        {!collapsed ? (
          <div style={{ fontWeight: 800, fontSize: 17, letterSpacing: -0.2, color: 'var(--ink)', display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
            <BrandDot />
            <span>ModelArena</span>
          </div>
        ) : <BrandDot />}
        {!collapsed && (
          <button onClick={onToggleCollapse} title="收起侧栏" style={iconBtnStyle}>
            <IconCollapse />
          </button>
        )}
      </div>

      {collapsed && (
        <div style={{ padding: '0 14px 8px' }}>
          <button onClick={onToggleCollapse} title="展开侧栏"
            style={{ ...iconBtnStyle, width: 40, height: 40, borderRadius: 10 }}>
            <IconExpand />
          </button>
        </div>
      )}

      {/* 主体 */}
      <div style={{ padding: '6px 14px 12px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {!collapsed ? (
          <>
            <button onClick={onNewChat} style={{
              width: '100%', padding: '11px 14px', borderRadius: 12, border: '1px solid var(--line-2)',
              background: '#fff', color: 'var(--ink)', fontWeight: 600, fontSize: 13.5,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              boxShadow: '0 1px 0 rgba(15,22,38,.02)',
            }}>
              <IconPlus /> 新对话
            </button>

            {/* 布局切换 */}
            <div style={{
              display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6,
              padding: 4, background: '#eef0f5', borderRadius: 12,
            }}>
              {LAYOUTS.map(({ n, Icon, label }) => (
                <button key={n} title={label} onClick={() => onLayoutChange(n)} style={{
                  height: 36, borderRadius: 8, border: 'none',
                  background: layout === n ? '#fff' : 'transparent',
                  color: layout === n ? 'var(--accent)' : 'var(--muted)',
                  boxShadow: layout === n ? '0 1px 0 rgba(15,22,38,.04), 0 4px 10px -6px rgba(15,22,38,.18)' : 'none',
                  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Icon />
                </button>
              ))}
            </div>

            {/* 历史记录 */}
            {Object.entries(groups).map(([label, items]) => (
              <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 2 }}>
                <div style={{ color: 'var(--muted-2)', fontSize: 11.5, fontWeight: 600, padding: '6px 8px 4px', letterSpacing: 0.6, textTransform: 'uppercase' }}>
                  {label}
                </div>
                {items.map(h => (
                  <div key={h.id} onClick={() => onHistoryClick(h.id)} title={h.title} style={{
                    padding: '8px 10px', borderRadius: 10, fontSize: 13.5,
                    color: activeHistoryId === h.id ? 'var(--ink)' : 'var(--ink-2)',
                    background: activeHistoryId === h.id ? '#eef1f7' : 'transparent',
                    fontWeight: activeHistoryId === h.id ? 600 : 500,
                    cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>
                    {h.title}
                  </div>
                ))}
              </div>
            ))}

            {history.length === 0 && (
              <div style={{ color: 'var(--muted-2)', fontSize: 12.5, textAlign: 'center', padding: '16px 0' }}>
                暂无历史记录
              </div>
            )}
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <button onClick={onNewChat} title="新对话"
              style={{ ...iconBtnStyle, width: 40, height: 40, padding: 0, borderRadius: 10 }}>
              <IconPlus />
            </button>
          </div>
        )}
      </div>

      {/* 底部：设置入口 */}
      <div style={{ padding: 12, borderTop: '1px solid var(--line)', display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link href="/settings" title="设置" style={{
          width: 36, height: 36, borderRadius: 10, border: '1px solid var(--line)',
          background: '#fff', color: 'var(--muted)',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          textDecoration: 'none',
        }}>
          <IconSettings />
        </Link>
        {!collapsed && (
          <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2, overflow: 'hidden' }}>
            <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              设置 / API Keys
            </span>
            <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>配置模型接入方式</span>
          </div>
        )}
      </div>
    </aside>
  )
}

function BrandDot() {
  return (
    <span style={{
      width: 22, height: 22, borderRadius: 7,
      background: 'linear-gradient(140deg,#2f5bff,#7a3dff)',
      boxShadow: '0 4px 12px -4px rgba(47,91,255,.55)',
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      color: '#fff', fontWeight: 800, fontSize: 12, flexShrink: 0,
    }}>M</span>
  )
}

const iconBtnStyle: React.CSSProperties = {
  width: 28, height: 28, borderRadius: 8, border: '1px solid var(--line)',
  background: '#fff', color: 'var(--muted)',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
}
