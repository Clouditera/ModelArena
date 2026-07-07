/**
 * 扩展端 UiRuntime：把浏览器扩展特有的能力（chrome.storage / chrome.downloads /
 * 打包时通过 wxt import 的 svg 静态资源）打包成 UiRuntime，注入给 shared-ui 组件。
 */
import type { UiRuntime } from '@model-arena/shared-ui'
import { saveToChromeStorage } from './chromeStorage'

// 品牌 icon
import iconChatGPT from '../public/icons/chatGPT.svg'
import iconClaude from '../public/icons/Claude.svg'
import iconGemini from '../public/icons/Gemini.svg'
import iconDeepSeek from '../public/icons/deepseek.svg'
import iconKIMI from '../public/icons/KIMI.svg'
import iconQwen from '../public/icons/千问.svg'
import iconGLM from '../public/icons/智谱GLM.svg'
import iconMiniMax from '../public/icons/MiniMax.svg'
import iconXiaoMiMiMo from '../public/icons/xiaomimimo.svg'

// UI 图标
import summaryClickedIcon from '../public/icons/summary_clicked.svg'
import summaryUnclickedIcon from '../public/icons/summary_unclicked.svg'
import feedbackIcon from '../public/icons/feedback.svg'
import addIcon from '../public/icons/添加.svg'

const SUMMARY_PROXY_URL =
  (import.meta as any).env?.VITE_SUMMARY_PROXY_URL
  ?? 'https://model-summary.clouditera.online'

const FEEDBACK_URL = `${SUMMARY_PROXY_URL.replace(/\/$/, '')}/feedback`

const AUTH_API_BASE_URL =
  (import.meta as any).env?.VITE_AUTH_API_BASE_URL
  ?? 'http://localhost:3100'

export const MODEL_ICON_MAP: Record<string, string> = {
  // web:xxx 精确匹配
  'web:chatgpt':  iconChatGPT,
  'web:claude':   iconClaude,
  'web:gemini':   iconGemini,
  'web:kimi':     iconKIMI,
  'web:glm':      iconGLM,
  'web:deepseek': iconDeepSeek,
  // vendor 精确匹配（fallback）
  'OpenAI':      iconChatGPT,
  'Anthropic':   iconClaude,
  'Google':      iconGemini,
  'DeepSeek':    iconDeepSeek,
  'Moonshot AI': iconKIMI,
  '阿里云':       iconQwen,
  '智谱 AI':      iconGLM,
  'MiniMax':     iconMiniMax,
  'MiMo':        iconXiaoMiMiMo,
}

export const extensionRuntime: UiRuntime = {
  appVersion: (globalThis as any).chrome?.runtime?.getManifest?.()?.version,
  feedbackUrl: FEEDBACK_URL,
  summaryProxyUrl: SUMMARY_PROXY_URL,
  summaryModel: 'GLM-4-Flash-250414',
  saveSettings: saveToChromeStorage,
  downloadBlob: (blob, filename) => {
    const url = URL.createObjectURL(blob)
    const chromeDownloads = (globalThis as any).chrome?.downloads
    if (chromeDownloads?.download) {
      chromeDownloads.download(
        { url, filename, saveAs: true },
        () => { setTimeout(() => URL.revokeObjectURL(url), 60_000) },
      )
    } else {
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    }
  },
  modelIconMap: MODEL_ICON_MAP,
  summaryIcons: { clicked: summaryClickedIcon, unclicked: summaryUnclickedIcon },
  feedbackIcon,
  addIcon,
  isExtension: true,
  authApiBaseUrl: AUTH_API_BASE_URL,
}
