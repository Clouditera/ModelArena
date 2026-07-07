import type { AppSettings } from '@model-arena/core'

/**
 * 平台 / 运行时抽象。extension 和 web 通过传入不同的 UiRuntime 来定制平台相关行为。
 */
export interface UiRuntime {
  /** 用于 FeedbackModal 展示版本号（chrome.runtime.getManifest 或 process.env.NEXT_PUBLIC_APP_VERSION） */
  appVersion?: string
  /** 反馈接口 URL */
  feedbackUrl: string
  /** 总结代理接口 URL（OpenAI 兼容 SSE） */
  summaryProxyUrl: string
  /** 总结代理使用的模型名 */
  summaryModel?: string
  /** 保存 settings 到底层存储（extension: chrome.storage.local；web: localStorage 或者 http） */
  saveSettings?: (settings: AppSettings) => Promise<void>
  /** PDF blob 下载：可选，未提供时使用 <a download> 回退 */
  downloadBlob?: (blob: Blob, filename: string) => Promise<void> | void
  /** 品牌模型 icon 映射：key = vendor 名称或 modelId；未命中时用 model.glyph */
  modelIconMap?: Record<string, string>
  /** 总结浮标 clicked / unclicked 图标 URL */
  summaryIcons?: { clicked: string; unclicked: string }
  /** 反馈图标 URL（侧栏按钮用） */
  feedbackIcon?: string
  /** 添加按钮图标 URL（渠道配置用） */
  addIcon?: string
  /** 是否为浏览器扩展环境（true = 完整功能；false = Web 端，Web 直连需要提示） */
  isExtension?: boolean
  /** 认证 API 前缀。web = ''（同源）；extension = 完整域名如 'https://arena.example.com' */
  authApiBaseUrl?: string
}

/** 默认 fallback：downloadBlob 使用 <a download> */
export function defaultDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
