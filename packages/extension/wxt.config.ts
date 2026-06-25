import { defineConfig } from 'wxt'

export default defineConfig({
  srcDir: 'src',
  outDir: '../../',
  extensionApi: 'chrome',
  manifest: {
    name: 'ModelArena',
    version: '0.2.6',
    description: '同屏对比主流大模型，快速找到最优解',
    permissions: ['storage', 'activeTab', 'scripting', 'tabs', 'downloads'],
    host_permissions: [
      // API 端点（API Key 直连模式）
      'https://api.openai.com/*',
      'https://api.anthropic.com/*',
      'https://generativelanguage.googleapis.com/*',
      'https://api.deepseek.com/*',
      'https://api.moonshot.cn/*',
      'https://dashscope.aliyuncs.com/*',
      'https://open.bigmodel.cn/*',
      'https://api.minimaxi.com/*',
      'https://api.cloudrouter.online/*',
      'https://console.cloudrouter.online/*',
      // Web 直连模式（需登录对应站点）
      'https://chatgpt.com/*',
      'https://chat.openai.com/*',
      'https://claude.ai/*',
      'https://gemini.google.com/*',
      'https://www.kimi.com/*',
      'https://kimi.com/*',
      'https://kimi.moonshot.cn/*',
      'https://moonshot.cn/*',
      'https://tongyi.aliyun.com/*',
      'https://chat.qwen.ai/*',
      'https://chatglm.cn/*',
      'https://chat.deepseek.com/*',
      // 总结代理（具体域名，不用通配符以避免 Chrome 触发 On-Click 默认模式）
      'https://model-summary.clouditera.online/*',
      'https://modelarena-summary-proxy.kangkangli.workers.dev/*',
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
