import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AppSettings, Conversation, Message, ModelInfo, ModelSession, SummaryCacheEntry } from '../types/index'
import { buildRegistry, listAvailableModels, listAvailableModelsAsync, resolveProvider, isCrModelsCached } from '../providers/index'
import { WEB_MODELS } from '../providers/web/models'

function friendlyError(errStr: string, modelId?: string): string {
  if (errStr.includes('not supported in this group'))
    return `模型 ${modelId ?? ''} 不在您的 CloudRouter 分组中，请在设置中配置对应厂商的 Key`
  if (errStr.includes('No available account'))
    return `CloudRouter 暂时没有可用的 ${modelId ?? '该模型'} 账号，请稍后重试或换用其他模型`
  if (errStr.includes('InvalidSubscription') || errStr.includes('CodingPlan') || errStr.includes('subscription'))
    return `CloudRouter 的 ${modelId ?? '该模型'} 服务账号订阅已过期，暂时不可用，请联系 CloudRouter 或换用其他模型`
  if (errStr.includes('not supported for this platform') || errStr.includes('Unsupported protocol'))
    return `当前渠道不支持模型 ${modelId ?? ''}，请在设置 → 访问渠道配置中，将该模型分配到支持它的渠道`
  if (errStr.includes('503'))
    return `服务暂时不可用（503），请稍后重试或确认渠道是否支持模型 ${modelId ?? ''}`
  if (errStr.includes('401') || errStr.includes('Unauthorized'))
    return `API Key 无效或已过期，请在设置中重新配置`
  if (errStr.includes('429') || errStr.includes('rate limit') || errStr.includes('Rate limit'))
    return `请求频率过高，请稍后重试`
  if (errStr.includes('insufficient_quota') || errStr.includes('balance'))
    return `账号余额不足，请充值后重试`
  if (errStr.includes('Failed to fetch') || errStr.includes('NetworkError') || errStr.includes('network'))
    return `网络请求失败，请检查网络连接`
  return errStr
}

interface Pane {
  id: string
  modelId: string
  messages: Message[]
  streamingText: string | undefined
  status: 'idle' | 'streaming' | 'error'
  lastUser: string | null
  error?: string
}

interface ArenaState {
  settings: AppSettings
  updateSettings: (patch: Partial<AppSettings>) => void

  availableModels: ModelInfo[]
  refreshModels: () => void

  layout: 1 | 2 | 3 | 4 | 6
  setLayout: (n: 1 | 2 | 3 | 4 | 6) => void

  panes: Pane[]
  setPaneModel: (paneId: string, modelId: string) => void

  conversations: Conversation[]
  activeConversationId: string | null
  newConversation: () => void
  loadConversation: (id: string) => void
  deleteConversation: (id: string) => void

  broadcast: (text: string) => Promise<void>
  sendToPane: (paneId: string, text: string) => Promise<void>
  stopAll: () => void
  stopPane: (paneId: string) => void
  retryPane: (paneId: string) => void

  abortControllers: Map<string, AbortController>

  /** 总结缓存（LRU，容量 SUMMARY_CACHE_MAX） */
  summaryCache: SummaryCacheEntry[]
  getSummaryCache: (key: string) => string | null
  putSummaryCache: (key: string, text: string) => void

  /** 认证：登录成功后设置；退出时清空 */
  setAuth: (auth: import('../types/index').AuthState) => void
  clearAuth: () => void
}

/** 总结缓存最大条数 */
export const SUMMARY_CACHE_MAX = 20

const DEFAULT_SETTINGS: AppSettings = {
  apiKeys: {},
  cloudRouterKeys: {},
  defaultModels: [],
}

const LAYOUT_COUNTS = { 1: 1, 2: 2, 3: 3, 4: 4, 6: 6 } as const

// 旧模型 ID → 新模型 ID 的迁移映射
const MODEL_ID_MIGRATION: Record<string, string> = {
  'gemini-3.1-pro-high':            'gemini-2.5-pro',
  'gemini-3.1-pro-low':             'gemini-2.5-flash',
  'gemini-3.1-flash-image':         'gemini-2.5-flash',
  'gemini-3.1-flash-image-preview': 'gemini-2.5-flash',
}

const DEFAULT_MODEL_IDS = [
  'gpt-5.4',
  'claude-sonnet-4-6',
  'deepseek-v4-pro',
  'gemini-2.5-pro',
  'kimi-k2.6',
  'glm-5.1',
]

function makePanes(modelIds: string[], count: number): Pane[] {
  return Array.from({ length: count }, (_, i) => ({
    id: 'p_' + Math.random().toString(36).slice(2, 8),
    modelId: modelIds[i] ?? modelIds[i % modelIds.length] ?? 'gpt-4o',
    messages: [],
    streamingText: undefined,
    status: 'idle' as const,
    lastUser: null,
  }))
}

export const useArenaStore = create<ArenaState>()(
  persist(
    (set, get) => ({
      settings: DEFAULT_SETTINGS,
      updateSettings: (patch) => {
        const newSettings = { ...get().settings, ...patch }
        set(s => ({ settings: newSettings, availableModels: listAvailableModels(newSettings, true) }))
        // 异步拉取 CR 动态模型并更新，同时修正 pane 模型
        listAvailableModelsAsync(newSettings, true).then(models => {
          set({ availableModels: models })
          const availableIds = new Set(models.filter(m => m.available !== false).map(m => m.id))
          if (availableIds.size > 0) {
            const firstId = models.find(m => m.available !== false)!.id
            set(s => ({
              panes: s.panes.map(p =>
                availableIds.has(p.modelId) ? p : { ...p, modelId: firstId }
              )
            }))
          }
        }).catch(() => {})

        // 如果保存了 webCookies，把无法解析的面板自动切换到对应 Web 模型
        if (patch.webCookies) {
          const registry = buildRegistry(newSettings)
          const webCookieKeys = Object.keys(patch.webCookies).filter(k => patch.webCookies![k])
          // 构造 cookieKey -> modelId 映射，例如 chatgpt -> web:chatgpt
          const cookieToWebModel: Record<string, string> = {}
          for (const m of WEB_MODELS) {
            const key = m.id.replace('web:', '')
            if (webCookieKeys.includes(key)) cookieToWebModel[key] = m.id
          }
          const webModelIds = Object.values(cookieToWebModel)
          if (webModelIds.length === 0) return

          set(s => ({
            panes: s.panes.map((pane, idx) => {
              // 面板当前模型已可解析，不动
              if (resolveProvider(pane.modelId, registry, newSettings)) return pane
              // 切换到第 idx 个 web 模型（轮转），保持对话内容
              const targetModelId = webModelIds[idx % webModelIds.length]
              return { ...pane, modelId: targetModelId }
            }),
          }))
        }
      },

      availableModels: listAvailableModels(DEFAULT_SETTINGS, true),
      refreshModels: () => {
        set({ availableModels: listAvailableModels(get().settings, true) })
        listAvailableModelsAsync(get().settings, true).then(models => {
          set({ availableModels: models })
          // 把 pane 里不可用的 model 自动切换：先按迁移映射，再回落第一个可用
          const availableIds = new Set(models.filter(m => m.available !== false).map(m => m.id))
          if (availableIds.size > 0) {
            const firstId = models.find(m => m.available !== false)!.id
            set(s => ({
              panes: s.panes.map(p => {
                if (availableIds.has(p.modelId)) return p
                const migrated = MODEL_ID_MIGRATION[p.modelId]
                const nextId = (migrated && availableIds.has(migrated)) ? migrated : firstId
                return { ...p, modelId: nextId }
              })
            }))
          }
        }).catch(() => {})
      },

      layout: 2,
      setLayout: (n) => {
        set(s => {
          const count = LAYOUT_COUNTS[n]
          let panes = [...s.panes]
          if (panes.length > count) {
            panes = panes.slice(0, count)
          } else {
            const isWebMode = panes.length > 0 && panes.every(p => p.modelId.startsWith('web:'))
            const modelPool = isWebMode ? WEB_MODELS.map(m => m.id) : DEFAULT_MODEL_IDS
            while (panes.length < count) {
              const idx = panes.length
              panes.push({
                id: 'p_' + Math.random().toString(36).slice(2, 8),
                modelId: modelPool[idx % modelPool.length],
                messages: [],
                streamingText: undefined,
                status: 'idle',
                lastUser: null,
              })
            }
          }
          return { layout: n, panes }
        })
      },

      panes: makePanes(DEFAULT_MODEL_IDS, 2),
      setPaneModel: (paneId, modelId) => {
        set(s => ({ panes: s.panes.map(p => p.id === paneId ? { ...p, modelId } : p) }))
      },

      conversations: [],
      activeConversationId: null,
      newConversation: () => {
        const { panes, layout, activeConversationId } = get()
        const hasContent = panes.some(p => p.messages.length > 0)

        // 有内容且尚未保存时，先自动存档
        if (hasContent && !activeConversationId) {
          const sessions: ModelSession[] = panes.map(p => ({ modelId: p.modelId, messages: p.messages, isStreaming: false }))
          const title = panes.find(p => p.messages.length > 0)?.messages[0]?.content ?? '新对话'
          const conv: Conversation = {
            id: crypto.randomUUID(), title,
            models: panes.map(p => p.modelId), sessions, layout,
            createdAt: Date.now(), updatedAt: Date.now(),
          }
          set(s => ({ conversations: [conv, ...s.conversations] }))
        }

        set(s => ({
          activeConversationId: null,
          panes: s.panes.map(p => ({
            ...p, messages: [], streamingText: undefined,
            status: 'idle' as const, lastUser: null, error: undefined,
          })),
        }))
      },
      loadConversation: (id) => {
        const conv = get().conversations.find(c => c.id === id)
        if (!conv) return

        const newPanes: Pane[] = conv.sessions.map(s => ({
          id: 'p_' + Math.random().toString(36).slice(2, 8),
          modelId: s.modelId,
          messages: s.messages,
          streamingText: undefined,
          status: 'idle' as const,
          lastUser: [...s.messages].reverse().find(m => m.role === 'user')?.content ?? null,
          error: undefined,
        }))

        set({ activeConversationId: id, panes: newPanes, layout: conv.layout })
      },
      deleteConversation: (id) => {
        set(s => ({
          conversations: s.conversations.filter(c => c.id !== id),
          activeConversationId: s.activeConversationId === id ? null : s.activeConversationId,
        }))
      },

      abortControllers: new Map(),

      summaryCache: [],
      getSummaryCache: (key) => {
        const list = get().summaryCache
        const hit = list.find(e => e.key === key)
        if (!hit) return null
        // 命中即刷新 LRU 位置：把它挪到末尾
        set({
          summaryCache: [...list.filter(e => e.key !== key), { ...hit, ts: hit.ts }],
        })
        return hit.text
      },
      putSummaryCache: (key, text) => {
        const list = get().summaryCache.filter(e => e.key !== key)
        list.push({ key, text, ts: Date.now() })
        // 超容量丢头部
        while (list.length > SUMMARY_CACHE_MAX) list.shift()
        set({ summaryCache: list })
      },

      setAuth: (auth) => {
        set(s => ({ settings: { ...s.settings, auth } }))
      },
      clearAuth: () => {
        set(s => {
          const next = { ...s.settings }
          delete next.auth
          return { settings: next }
        })
      },

      broadcast: async (text) => {
        const { panes, settings } = get()

        // 如果配置了 CR key 但模型列表还没加载，先等一次加载，加载完后自动切换 pane
        const hasCrKeys = Object.values(settings.cloudRouterKeys ?? {}).some(k => !!k)
        if (hasCrKeys && !isCrModelsCached()) {
          try {
            const models = await listAvailableModelsAsync(settings, true)
            set({ availableModels: models })
            const availableIds = new Set(models.filter(m => m.available !== false).map(m => m.id))
            if (availableIds.size > 0) {
              const firstId = models.find(m => m.available !== false)!.id
              set(s => ({
                panes: s.panes.map(p =>
                  p.modelId.startsWith('web:') || availableIds.has(p.modelId) ? p : { ...p, modelId: firstId }
                )
              }))
            }
          } catch { /* 加载失败不阻塞发送 */ }
        }

        const { panes: currentPanes } = get()
        const registry = buildRegistry(settings)
        const userMsg: Message = { role: 'user', content: text }

        // 追加用户消息，开始 streaming
        set(s => ({
          panes: s.panes.map(p => ({
            ...p,
            messages: [...p.messages, userMsg],
            streamingText: '',
            status: 'streaming' as const,
            lastUser: text,
            error: undefined,
          }))
        }))

        const controllers = new Map<string, AbortController>()
        set({ abortControllers: controllers })

        await Promise.allSettled(currentPanes.map(async (pane) => {
          // 不可用模型（如 web:glm 待实现）直接设错误态，不发起请求
          const modelInfo = get().availableModels.find(m => m.id === pane.modelId)
          if (modelInfo?.available === false) {
            const errMsg = pane.modelId.startsWith('web:')
              ? '待实现'
              : `模型 ${pane.modelId} 未配置访问渠道信息，请在配置 Key → 配置页面完成或补全该模型的配置`
            set(s => ({ panes: s.panes.map(p => p.id === pane.id ? { ...p, status: 'error' as const, streamingText: undefined, error: errMsg } : p) }))
            return
          }

          const resolved = resolveProvider(pane.modelId, registry, settings)
          if (!resolved) {
            let errMsg: string
            if (settings.keyMode === 'relay' && settings.relayKeyMode !== 'per-vendor') {
              errMsg = `模型 ${pane.modelId} 所在渠道未配置 API Key 或 Base URL，请在设置 → 访问渠道配置中补全该渠道的配置`
            } else if (settings.keyMode === 'relay') {
              errMsg = `该模型所属厂商未配置 Key，请前往设置页添加对应厂商的 API Key`
            } else {
              errMsg = `该模型所属厂商未配置 Key，请前往设置页添加对应厂商的 API Key`
            }
            set(s => ({ panes: s.panes.map(p => p.id === pane.id ? { ...p, status: 'error' as const, streamingText: undefined, error: errMsg } : p) }))
            return
          }

          const ac = new AbortController()
          controllers.set(pane.id, ac)

          const messages = [...pane.messages, userMsg]
          let accumulated = ''  // 用局部变量追踪内容，避免依赖 store state 时序

          try {
            await resolved.provider.chatStream(
              resolved.resolvedModelId,
              messages,
              (chunk) => {
                if (chunk.done) {
                  if (chunk.error) {
                    set(s => ({ panes: s.panes.map(p => p.id === pane.id ? { ...p, status: 'error' as const, streamingText: undefined, error: chunk.error } : p) }))
                    return
                  }
                  if (!accumulated) {
                    const emptyErr = settings.keyMode === 'relay'
                      ? `模型 ${pane.modelId} 未返回任何内容，请检查中转站是否支持该模型`
                      : `模型 ${pane.modelId} 未返回任何内容，CloudRouter 当前分组可能不支持该模型，请尝试换用其他模型`
                    set(s => ({ panes: s.panes.map(p => p.id === pane.id ? { ...p, status: 'error' as const, streamingText: undefined, error: emptyErr } : p) }))
                    return
                  }
                  set(s => ({
                    panes: s.panes.map(p => {
                      if (p.id !== pane.id) return p
                      return { ...p, messages: [...p.messages, { role: 'assistant' as const, content: accumulated }], streamingText: undefined, status: 'idle' as const }
                    })
                  }))
                } else {
                  accumulated += chunk.delta
                  set(s => ({
                    panes: s.panes.map(p =>
                      p.id === pane.id ? { ...p, streamingText: accumulated } : p
                    )
                  }))
                }
              },
              ac.signal
            )
          } catch (err) {
            const isUserAbort = (err as Error).name === 'AbortError' && ac.signal.aborted
            if (!isUserAbort) {
              set(s => ({
                panes: s.panes.map(p =>
                  p.id === pane.id ? { ...p, status: 'error' as const, streamingText: undefined, error: friendlyError(String(err), pane.modelId) } : p
                )
              }))
            }
          }
        }))

        // 所有面板响应完成后，自动保存/更新当前对话
        const finalState = get()
        const finalPanes = finalState.panes
        const hasContent = finalPanes.some(p => p.messages.length > 0)
        if (hasContent) {
          const sessions: ModelSession[] = finalPanes.map(p => ({ modelId: p.modelId, messages: p.messages, isStreaming: false }))
          const title = finalPanes.find(p => p.messages.length > 0)?.messages[0]?.content ?? '新对话'
          const existingId = finalState.activeConversationId

          if (existingId && finalState.conversations.find(c => c.id === existingId)) {
            // 更新已有对话
            set(s => ({
              conversations: s.conversations.map(c =>
                c.id === existingId ? { ...c, sessions, updatedAt: Date.now() } : c
              ),
            }))
          } else {
            // 新建对话记录
            const conv: Conversation = {
              id: crypto.randomUUID(), title,
              models: finalPanes.map(p => p.modelId), sessions,
              layout: finalState.layout,
              createdAt: Date.now(), updatedAt: Date.now(),
            }
            set(s => ({
              activeConversationId: conv.id,
              conversations: [conv, ...s.conversations],
            }))
          }
        }
      },

      sendToPane: async (paneId, text) => {
        const { panes, settings } = get()
        const targetPane = panes.find(p => p.id === paneId)
        if (!targetPane) return

        // 若已有 CR key 但模型列表尚未加载，先等加载
        const hasCrKeys = Object.values(settings.cloudRouterKeys ?? {}).some(k => !!k)
        if (hasCrKeys && !isCrModelsCached()) {
          try {
            const models = await listAvailableModelsAsync(settings, true)
            set({ availableModels: models })
          } catch { /* 加载失败不阻塞发送 */ }
        }

        const registry = buildRegistry(settings)
        const userMsg: Message = { role: 'user', content: text }

        set(s => ({
          panes: s.panes.map(p =>
            p.id === paneId
              ? { ...p, messages: [...p.messages, userMsg], streamingText: '', status: 'streaming' as const, lastUser: text, error: undefined }
              : p
          )
        }))

        const pane = get().panes.find(p => p.id === paneId)!

        const modelInfo = get().availableModels.find(m => m.id === pane.modelId)
        if (modelInfo?.available === false) {
          const errMsg = pane.modelId.startsWith('web:')
            ? '待实现'
            : `模型 ${pane.modelId} 未配置访问渠道信息，请在配置 Key → 配置页面完成或补全该模型的配置`
          set(s => ({ panes: s.panes.map(p => p.id === paneId ? { ...p, status: 'error' as const, streamingText: undefined, error: errMsg } : p) }))
          return
        }

        const resolved = resolveProvider(pane.modelId, registry, settings)
        if (!resolved) {
          let errMsg: string
          if (settings.keyMode === 'relay' && settings.relayKeyMode !== 'per-vendor') {
            errMsg = `模型 ${pane.modelId} 所在渠道未配置 API Key 或 Base URL，请在设置 → 访问渠道配置中补全该渠道的配置`
          } else {
            errMsg = `该模型所属厂商未配置 Key，请前往设置页添加对应厂商的 API Key`
          }
          set(s => ({ panes: s.panes.map(p => p.id === paneId ? { ...p, status: 'error' as const, streamingText: undefined, error: errMsg } : p) }))
          return
        }

        const ac = new AbortController()
        const controllers = new Map(get().abortControllers)
        controllers.set(paneId, ac)
        set({ abortControllers: controllers })

        const messages = pane.messages
        let accumulated = ''

        try {
          await resolved.provider.chatStream(
            resolved.resolvedModelId,
            messages,
            (chunk) => {
              if (chunk.done) {
                if (chunk.error) {
                  set(s => ({ panes: s.panes.map(p => p.id === paneId ? { ...p, status: 'error' as const, streamingText: undefined, error: chunk.error } : p) }))
                  return
                }
                if (!accumulated) {
                  const emptyErr = settings.keyMode === 'relay'
                    ? `模型 ${pane.modelId} 未返回任何内容，请检查中转站是否支持该模型`
                    : `模型 ${pane.modelId} 未返回任何内容，CloudRouter 当前分组可能不支持该模型，请尝试换用其他模型`
                  set(s => ({ panes: s.panes.map(p => p.id === paneId ? { ...p, status: 'error' as const, streamingText: undefined, error: emptyErr } : p) }))
                  return
                }
                set(s => ({
                  panes: s.panes.map(p => {
                    if (p.id !== paneId) return p
                    return { ...p, messages: [...p.messages, { role: 'assistant' as const, content: accumulated }], streamingText: undefined, status: 'idle' as const }
                  })
                }))
              } else {
                accumulated += chunk.delta
                set(s => ({
                  panes: s.panes.map(p =>
                    p.id === paneId ? { ...p, streamingText: accumulated } : p
                  )
                }))
              }
            },
            ac.signal
          )
        } catch (err) {
          const isUserAbort = (err as Error).name === 'AbortError' && ac.signal.aborted
          if (!isUserAbort) {
            set(s => ({ panes: s.panes.map(p => p.id === paneId ? { ...p, status: 'error' as const, streamingText: undefined, error: friendlyError(String(err), pane.modelId) } : p) }))
          }
        }

        // 同步保存对话
        const finalState = get()
        const finalPanes = finalState.panes
        const hasContent = finalPanes.some(p => p.messages.length > 0)
        if (hasContent) {
          const sessions: ModelSession[] = finalPanes.map(p => ({ modelId: p.modelId, messages: p.messages, isStreaming: false }))
          const title = finalPanes.find(p => p.messages.length > 0)?.messages[0]?.content ?? '新对话'
          const existingId = finalState.activeConversationId
          if (existingId && finalState.conversations.find(c => c.id === existingId)) {
            set(s => ({
              conversations: s.conversations.map(c =>
                c.id === existingId ? { ...c, sessions, updatedAt: Date.now() } : c
              ),
            }))
          } else {
            const conv: Conversation = {
              id: crypto.randomUUID(), title,
              models: finalPanes.map(p => p.modelId), sessions,
              layout: finalState.layout,
              createdAt: Date.now(), updatedAt: Date.now(),
            }
            set(s => ({
              activeConversationId: conv.id,
              conversations: [conv, ...s.conversations],
            }))
          }
        }
      },

      stopAll: () => {
        const { abortControllers } = get()
        abortControllers.forEach(ac => ac.abort())
        set(s => ({
          panes: s.panes.map(p =>
            p.status === 'streaming'
              ? { ...p, status: 'idle' as const, messages: p.streamingText ? [...p.messages, { role: 'assistant' as const, content: p.streamingText + ' …(已停止)' }] : p.messages, streamingText: undefined }
              : p
          )
        }))
      },

      stopPane: (paneId) => {
        const { abortControllers } = get()
        abortControllers.get(paneId)?.abort()
        set(s => ({
          panes: s.panes.map(p =>
            p.id === paneId && p.status === 'streaming'
              ? { ...p, status: 'idle' as const, messages: p.streamingText ? [...p.messages, { role: 'assistant' as const, content: p.streamingText + ' …(已停止)' }] : p.messages, streamingText: undefined }
              : p
          )
        }))
      },

      retryPane: (paneId) => {
        const { panes, settings } = get()
        const pane = panes.find(p => p.id === paneId)
        if (!pane?.lastUser) return
        const registry = buildRegistry(settings)
        const resolved = resolveProvider(pane.modelId, registry, settings)
        if (!resolved) return

        // 移除最后一条 assistant 消息
        const msgs = [...pane.messages]
        if (msgs.length && msgs[msgs.length - 1].role === 'assistant') msgs.pop()

        set(s => ({
          panes: s.panes.map(p =>
            p.id === paneId ? { ...p, messages: msgs, streamingText: '', status: 'streaming' as const, error: undefined } : p
          )
        }))

        const ac = new AbortController()
        const controllers = new Map(get().abortControllers)
        controllers.set(paneId, ac)
        set({ abortControllers: controllers })

        resolved.provider.chatStream(
          resolved.resolvedModelId,
          msgs,
          (chunk) => {
            if (chunk.done) {
              set(s => ({
                panes: s.panes.map(p => {
                  if (p.id !== paneId) return p
                  return { ...p, messages: [...p.messages, { role: 'assistant' as const, content: p.streamingText ?? '' }], streamingText: undefined, status: 'idle' as const }
                })
              }))
            } else {
              set(s => ({
                panes: s.panes.map(p => p.id === paneId ? { ...p, streamingText: (p.streamingText ?? '') + chunk.delta } : p)
              }))
            }
          },
          ac.signal
        ).catch(err => {
          const isUserAbort = (err as Error).name === 'AbortError' && ac.signal.aborted
          if (!isUserAbort) {
            set(s => ({ panes: s.panes.map(p => p.id === paneId ? { ...p, status: 'error' as const, streamingText: undefined, error: friendlyError(String(err), pane.modelId) } : p) }))
          }
        })
      },
    }),
    {
      name: 'model-arena',
      partialize: (s) => ({
        settings: s.settings,
        layout: s.layout,
        conversations: s.conversations,
        panes: s.panes.map(p => ({ ...p, streamingText: undefined, status: 'idle' })),
        summaryCache: s.summaryCache,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        // 迁移旧格式 modelId（如 openai/gpt-4o → gpt-4o）
        const migratedPanes = state.panes.map(p => ({
          ...p,
          modelId: p.modelId.includes('/') && !p.modelId.startsWith('web:')
            ? p.modelId.split('/').slice(1).join('/')
            : p.modelId,
        }))
        state.panes = migratedPanes
        state.refreshModels()
      },
    }
  )
)

export type { Pane }
