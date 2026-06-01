import { defineConfig } from 'wxt'

export default defineConfig({
  srcDir: 'src',
  extensionApi: 'chrome',
  manifest: {
    name: 'ModelArena',
    version: '0.2.3',
    description: '同屏对比主流大模型，快速找到最优解',
    permissions: ['storage', 'contextMenus', 'activeTab', 'scripting', 'tabs'],
    host_permissions: [
      'https://chatgpt.com/*',
      'https://chat.openai.com/*',
      'https://claude.ai/*',
      'https://gemini.google.com/*',
      'https://www.kimi.com/*',
      'https://kimi.com/*',
      'https://moonshot.cn/*',
      'https://tongyi.aliyun.com/*',
      'https://chatglm.cn/*',
    ],
    options_ui: {
      page: 'options.html',
      open_in_tab: true,
    },
    action: {
      default_title: 'ModelArena',
      default_icon: {
        16: 'icons/icon-16.png',
        32: 'icons/icon-32.png',
        48: 'icons/icon-48.png',
        128: 'icons/icon-128.png',
      },
    },
    icons: {
      16: 'icons/icon-16.png',
      32: 'icons/icon-32.png',
      48: 'icons/icon-48.png',
      128: 'icons/icon-128.png',
    },
  },
  vite: () => ({
    resolve: {
      alias: {
        '@model-arena/core': '../core/src/index.ts',
      },
    },
  }),
})
