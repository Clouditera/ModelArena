import { defineConfig } from 'wxt'

// Manifest V3 禁止远程托管代码。jspdf 的 `pdfobjectnewwindow` 输出模式
// 在源码里硬编码了 `https://cdnjs.cloudflare.com/.../pdfobject.min.js`，
// 即便我们只调用 output('blob') 也会被打包进 chunk，触发 Chrome 商店审核拒绝。
// 顺带把 jspdf/pdfkit 源码里残留的 .js 出处注释 URL 一并抹除，避免未来扫描误判。
function stripJsPdfRemoteCode() {
  const REMOTE_JS_URL_RE = /https?:\/\/[^\s"'`<>]+\.(?:js|mjs|cjs)\b/g
  const INTEGRITY_RE =
    /sha512-4ze\/a9\/4jqu\+tX9dfOqJYSvyYd5M6qum\/3HpCLr\+\/Jqf0whc37VUbkpNGHR7\/8pSnCFw47T1fmIpwBV7UySh3g==/g
  return {
    name: 'strip-jspdf-remote-code',
    apply: 'build' as const,
    enforce: 'post' as const,
    renderChunk(code: string) {
      if (!REMOTE_JS_URL_RE.test(code) && !INTEGRITY_RE.test(code)) return null
      REMOTE_JS_URL_RE.lastIndex = 0
      INTEGRITY_RE.lastIndex = 0
      const next = code.replace(REMOTE_JS_URL_RE, '').replace(INTEGRITY_RE, '')
      return next === code ? null : { code: next, map: null }
    },
  }
}

export default defineConfig({
  srcDir: 'src',
  outDir: '../../',
  extensionApi: 'chrome',
  manifest: {
    name: 'ModelArena',
    version: '0.2.9',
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
      // 认证接口（本地开发 + 生产）
      'http://localhost:3100/*',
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
    plugins: [stripJsPdfRemoteCode()],
  }),
})
