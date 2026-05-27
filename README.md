# ModelArena

同屏对比主流大模型，快速找到最优解。

## 功能

- 聚合 OpenAI / Anthropic / Google Gemini / 智谱 GLM / DeepSeek / Moonshot (Kimi) / 阿里云千问
- 支持 CloudRouter 统一 Key（无需逐一申请，[cloudrouter.online](https://www.cloudrouter.online/) 注册即用）
- 多模型并发流式对话，同屏对比
- 用户自填 API Key，本地加密存储，无需后端
- 网页版（Next.js）+ Chrome 插件（Side Panel / New Tab 双形态）

## 技术栈

| 层 | 技术 |
|---|---|
| 共享逻辑 | `packages/core` — TypeScript + Zustand |
| 网页版 | `packages/web` — Next.js 14 + Tailwind CSS |
| Chrome 插件 | `packages/extension` — WXT + React |

## Monorepo 结构

```
ModelArena/
├── packages/
│   ├── core/               # 共享：Provider 适配器、类型、Zustand store
│   │   └── src/
│   │       ├── types/      # Message、ModelInfo、Conversation 等类型
│   │       ├── providers/  # openai / anthropic / gemini / zhipu
│   │       ├── store/      # Zustand 全局状态
│   │       └── index.ts
│   ├── web/                # Next.js 14 网页版
│   │   └── src/
│   │       ├── app/        # App Router 页面（/ 和 /settings）
│   │       ├── components/ # chat / ui 组件
│   │       └── hooks/
│   └── extension/          # Chrome MV3 插件（WXT）
│       └── src/
│           ├── entrypoints/    # WXT 入口：background / sidepanel / newtab / options / content
│           └── components/     # 共享 UI 组件（PaneChat、MiniComposer、Icons）
├── docs/dev/               # 需求 & 设计文档
├── scripts/dev.sh          # 一键启动开发环境
├── package.json            # npm workspaces 根配置
└── tsconfig.base.json      # 共享 TS 配置
```

## 快速开始

```bash
# 安装依赖
npm install

# 同时启动网页版 + 插件开发
./scripts/dev.sh

# 或分别启动
npm run dev:web    # http://localhost:3000
npm run dev:ext    # 产物在 packages/extension/.output/chrome-mv3
```

**加载 Chrome 插件**：打开 `chrome://extensions` → 开发者模式 → 加载已解压 → 选择 `packages/extension/.output/chrome-mv3`

## API Key 配置

访问 http://localhost:3000/settings，填写各厂商 API Key（本地加密存储，不经过任何服务器）。
