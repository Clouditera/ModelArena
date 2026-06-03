import type { ModelInfo } from '../../types/index'

// Web 直连模型列表（不消耗 API 额度，需登录对应网站）
export const WEB_MODELS: ModelInfo[] = [
  {
    id: 'web:chatgpt',
    name: 'ChatGPT (Web)',
    provider: 'web',
    vendor: 'OpenAI Web',
    tag: '免 Key · 需登录',
    ctx: '?',
    color: '#0f1626',
    glyph: 'G',
  },
  {
    id: 'web:claude',
    name: 'Claude (Web)',
    provider: 'web',
    vendor: 'Anthropic Web',
    tag: '免 Key · 需登录',
    ctx: '?',
    color: '#c85c1a',
    glyph: 'C',
  },
  {
    id: 'web:deepseek',
    name: 'DeepSeek (Web)',
    provider: 'web',
    vendor: 'DeepSeek Web',
    tag: '免 Key · 需登录',
    ctx: '?',
    color: '#2b5ce6',
    glyph: 'D',
  },
  {
    id: 'web:gemini',
    name: 'Gemini (Web)',
    provider: 'web',
    vendor: 'Google Web',
    tag: '免 Key · 需登录',
    ctx: '?',
    color: '#1a73e8',
    glyph: 'G',
  },
  {
    id: 'web:kimi',
    name: 'Kimi (Web)',
    provider: 'web',
    vendor: 'Moonshot Web',
    tag: '免 Key · 需登录',
    ctx: '?',
    color: '#7c3aed',
    glyph: 'K',
  },
  {
    id: 'web:qwen',
    name: '通义千问 (Web)',
    provider: 'web',
    vendor: '阿里云 Web',
    tag: '免 Key · 需登录',
    ctx: '?',
    color: '#ff6a00',
    glyph: 'Q',
  },
  {
    id: 'web:glm',
    name: '智谱清言 (Web)',
    provider: 'web',
    vendor: '智谱 Web',
    tag: '待实现',
    ctx: '?',
    color: '#1a6ef5',
    glyph: 'Z',
    available: false,
  },
]

export type WebModelId = 'web:chatgpt' | 'web:claude' | 'web:deepseek' | 'web:gemini' | 'web:glm' | 'web:kimi' | 'web:qwen'

// 每个 Web 模型需要登录的网址，用于提示用户
export const WEB_LOGIN_URLS: Record<WebModelId, string> = {
  'web:chatgpt': 'https://chatgpt.com',
  'web:claude': 'https://claude.ai',
  'web:deepseek': 'https://chat.deepseek.com',
  'web:gemini': 'https://gemini.google.com',
  'web:glm': 'https://chatglm.cn',
  'web:kimi': 'https://www.kimi.com',
  'web:qwen': 'https://chat.qwen.ai',
}

// 各 Web 模型的请求配置
export interface WebRequestConfig {
  url: string
  method: 'POST' | 'GET'
  buildHeaders: (cookies?: string) => Record<string, string>
  buildBody: (messages: { role: string; content: string }[], conversationId?: string) => unknown
  parseChunk: (raw: string) => { text?: string; done?: boolean; conversationId?: string }
  loginCheckUrl: string
}

export function getWebRequestConfig(modelId: WebModelId): WebRequestConfig {
  switch (modelId) {
    case 'web:chatgpt':
      return {
        loginCheckUrl: 'https://chatgpt.com/api/auth/session',
        url: 'https://chatgpt.com/backend-api/conversation',
        method: 'POST',
        buildHeaders: () => ({
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        }),
        buildBody: (messages) => ({
          action: 'next',
          messages: messages.slice(-1).map(m => ({
            id: crypto.randomUUID(),
            role: m.role === 'user' ? 'user' : 'assistant',
            author: { role: m.role === 'user' ? 'user' : 'assistant' },
            content: { content_type: 'text', parts: [m.content] },
          })),
          model: 'auto',
          parent_message_id: crypto.randomUUID(),
          timezone_offset_min: -480,
          history_and_training_disabled: true,
        }),
        parseChunk: (raw) => {
          if (raw === '[DONE]') return { done: true }
          try {
            const d = JSON.parse(raw)
            if (d.message?.status === 'finished_successfully') return { done: true }
            const text = d.message?.content?.parts?.[0]
            const convId = d.conversation_id
            if (typeof text === 'string') return { text, conversationId: convId }
          } catch { /* skip */ }
          return {}
        },
      }

    case 'web:claude':
      return {
        loginCheckUrl: 'https://claude.ai/api/auth/current_account',
        url: 'https://claude.ai/api/organizations/__ORG__/chat_conversations/__CONV__/completion',
        method: 'POST',
        buildHeaders: () => ({
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          'anthropic-client-version': '2024-05-27',
        }),
        buildBody: (messages) => ({
          prompt: messages[messages.length - 1]?.content ?? '',
          timezone: 'Asia/Shanghai',
          attachments: [],
          files: [],
        }),
        parseChunk: (raw) => {
          try {
            const d = JSON.parse(raw)
            if (d.type === 'completion') return { text: d.completion }
            if (d.type === 'message_stop') return { done: true }
          } catch { /* skip */ }
          return {}
        },
      }

    case 'web:deepseek':
      return {
        loginCheckUrl: 'https://chat.deepseek.com/api/v0/users/current',
        url: 'https://chat.deepseek.com/api/v0/chat/completions',
        method: 'POST',
        buildHeaders: () => ({
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        }),
        buildBody: (messages) => ({
          model: 'deepseek_chat',
          messages: messages.map(m => ({ role: m.role, content: m.content })),
          stream: true,
        }),
        parseChunk: (raw) => {
          if (raw === '[DONE]') return { done: true }
          try {
            const d = JSON.parse(raw)
            const text = d.choices?.[0]?.delta?.content
            if (typeof text === 'string') return { text }
          } catch { /* skip */ }
          return {}
        },
      }

    case 'web:gemini':
      return {
        loginCheckUrl: 'https://gemini.google.com/app',
        url: 'https://gemini.google.com/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate',
        method: 'POST',
        buildHeaders: () => ({
          'Content-Type': 'application/x-www-form-urlencoded',
        }),
        buildBody: (messages) => {
          const text = messages[messages.length - 1]?.content ?? ''
          const payload = JSON.stringify([[text], null, ['', '', '']]).replace(/\//g, '\\/')
          return `f.req=${encodeURIComponent(JSON.stringify([null, payload]))}&at=`
        },
        parseChunk: (raw) => {
          try {
            const lines = raw.split('\n').filter(l => l.trim())
            for (const line of lines) {
              const d = JSON.parse(line)
              const text = d?.[0]?.[2]?.[4]?.[0]?.[1]?.[0]
              if (typeof text === 'string') return { text }
            }
          } catch { /* skip */ }
          return {}
        },
      }

    case 'web:glm':
      return {
        loginCheckUrl: 'https://chatglm.cn/chatglm/user-api/user/info',
        url: 'https://chatglm.cn/chatglm/frontend-api/conversation/new',
        method: 'POST',
        buildHeaders: () => ({
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        }),
        buildBody: (messages) => ({
          prompt: messages[messages.length - 1]?.content ?? '',
          source: 'pc',
        }),
        parseChunk: (raw) => {
          try {
            const d = JSON.parse(raw)
            if (d.event === 'finish') return { done: true }
            if (d.event === 'add' && typeof d.text === 'string') return { text: d.text }
          } catch { /* skip */ }
          return {}
        },
      }

    case 'web:kimi':
      return {
        loginCheckUrl: 'https://www.kimi.com/api/user',
        url: 'https://www.kimi.com/api/chat/__CONV__/completion/stream',
        method: 'POST',
        buildHeaders: () => ({
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
        }),
        buildBody: (messages) => ({
          messages: messages.map(m => ({ role: m.role, content: m.content })),
          use_search: false,
          extend: { sidebar: true },
        }),
        parseChunk: (raw) => {
          try {
            const d = JSON.parse(raw)
            if (d.event === 'cmpl' && d.text) return { text: d.text }
            if (d.event === 'all_done') return { done: true }
          } catch { /* skip */ }
          return {}
        },
      }

    case 'web:qwen':
      return {
        loginCheckUrl: 'https://tongyi.aliyun.com/qianwen/api/user/current',
        url: 'https://tongyi.aliyun.com/qianwen/api/chat/completions',
        method: 'POST',
        buildHeaders: () => ({
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          'X-Platform': 'web',
        }),
        buildBody: (messages) => ({
          model: 'qwen-max',
          messages: messages.map(m => ({ role: m.role, content: m.content })),
          stream: true,
        }),
        parseChunk: (raw) => {
          if (raw === '[DONE]') return { done: true }
          try {
            const d = JSON.parse(raw)
            const text = d.choices?.[0]?.delta?.content
            if (typeof text === 'string') return { text }
          } catch { /* skip */ }
          return {}
        },
      }
  }
}
