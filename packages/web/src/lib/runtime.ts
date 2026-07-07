'use client'

import type { UiRuntime } from '@model-arena/shared-ui'
import { defaultDownloadBlob } from '@model-arena/shared-ui'
import type { AppSettings } from '@model-arena/core'

const SUMMARY_PROXY_URL =
  process.env.NEXT_PUBLIC_SUMMARY_PROXY_URL
  ?? 'https://model-summary.clouditera.online'

const FEEDBACK_URL = `${SUMMARY_PROXY_URL.replace(/\/$/, '')}/feedback`

export const MODEL_ICON_MAP: Record<string, string> = {
  'web:chatgpt':  '/icons/chatGPT.svg',
  'web:claude':   '/icons/Claude.svg',
  'web:gemini':   '/icons/Gemini.svg',
  'web:kimi':     '/icons/KIMI.svg',
  'web:glm':      '/icons/智谱GLM.svg',
  'web:deepseek': '/icons/deepseek.svg',
  'OpenAI':      '/icons/chatGPT.svg',
  'Anthropic':   '/icons/Claude.svg',
  'Google':      '/icons/Gemini.svg',
  'DeepSeek':    '/icons/deepseek.svg',
  'Moonshot AI': '/icons/KIMI.svg',
  '阿里云':       '/icons/千问.svg',
  '智谱 AI':      '/icons/智谱GLM.svg',
  'MiniMax':     '/icons/MiniMax.svg',
  'MiMo':        '/icons/xiaomimimo.svg',
}

/**
 * Web 端不使用 chrome.storage —— 直接依赖 zustand persist 到 localStorage，
 * 因此 saveSettings 只做「触发一次持久化」的无副作用调用。
 */
async function saveSettingsWeb(_settings: AppSettings): Promise<void> {
  // zustand persist 会自动写入 localStorage
}

export const webRuntime: UiRuntime = {
  appVersion: process.env.NEXT_PUBLIC_APP_VERSION,
  feedbackUrl: FEEDBACK_URL,
  summaryProxyUrl: SUMMARY_PROXY_URL,
  summaryModel: 'GLM-4-Flash-250414',
  saveSettings: saveSettingsWeb,
  downloadBlob: defaultDownloadBlob,
  modelIconMap: MODEL_ICON_MAP,
  summaryIcons: {
    clicked: '/icons/summary_clicked.svg',
    unclicked: '/icons/summary_unclicked.svg',
  },
  feedbackIcon: '/icons/feedback.svg',
  addIcon: '/icons/添加.svg',
  isExtension: false,
  authApiBaseUrl: '', // 同源，不加前缀
}
