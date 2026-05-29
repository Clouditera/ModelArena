import { defineConfig } from 'wxt'

export default defineConfig({
  srcDir: 'src',
  extensionApi: 'chrome',
  manifest: {
    name: 'ModelArena',
    version: '0.2.1',
    description: '同屏对比主流大模型，快速找到最优解',
    permissions: ['storage', 'contextMenus', 'activeTab', 'scripting', 'tabs'],
    host_permissions: [
      'https://api.openai.com/*',
      'https://api.anthropic.com/*',
      'https://generativelanguage.googleapis.com/*',
      'https://open.bigmodel.cn/*',
      'https://api.deepseek.com/*',
      'https://api.moonshot.cn/*',
      'https://dashscope.aliyuncs.com/*',
      'https://api.cloudrouter.online/*',
      'https://console.cloudrouter.online/*',
      'https://chatgpt.com/*',
      'https://claude.ai/*',
      'https://gemini.google.com/*',
      'https://chatglm.cn/*',
      'https://www.kimi.com/*',
      'https://kimi.com/*',
      'https://tongyi.aliyun.com/*',
      'https://chat.qwen.ai/*',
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
