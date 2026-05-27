/**
 * 把 zustand store 的 settings 绑定到 chrome.storage.local。
 * 每个扩展页面在启动时调用 initChromeStorage()，它会：
 *   1. 从 chrome.storage.local 读取已保存的 settings 并写入 store
 *   2. 订阅 chrome.storage.onChanged，跨页面同步 settings
 * Options 页的 handleSave 应调用 saveToChromeStorage() 代替 updateSettings。
 */
import { useArenaStore } from '@model-arena/core'
import type { AppSettings } from '@model-arena/core'

const STORAGE_KEY = 'model-arena-settings'

export async function initChromeStorage(): Promise<void> {
  // 从 chrome.storage.local 读取已保存的 settings
  const result = await chrome.storage.local.get(STORAGE_KEY)
  const saved = result[STORAGE_KEY] as AppSettings | undefined
  if (saved) {
    useArenaStore.getState().updateSettings(saved)
  }

  // 监听其他页面（如 options）对 settings 的变更
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[STORAGE_KEY]) return
    const newSettings = changes[STORAGE_KEY].newValue as AppSettings | undefined
    if (newSettings) {
      useArenaStore.getState().updateSettings(newSettings)
    }
  })
}

export async function saveToChromeStorage(settings: AppSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: settings })
}

export function getCurrentSettings(): AppSettings {
  return useArenaStore.getState().settings
}
