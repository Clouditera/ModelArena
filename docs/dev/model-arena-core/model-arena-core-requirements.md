---
feature: model-arena-core
complexity: complex
generated_by: clarify
generated_at: 2026-05-21T00:00:00Z
version: 7
---

# 需求文档：ModelArena 多模型智能对话平台

## 1. 概述

**一句话描述**：聚合主流大模型厂商 API，让用户在同一屏幕内并发对比多个模型的回答，快速筛选最优解。

**核心价值**：消除用户在不同产品间反复切换的成本，通过同屏并排展示让模型间差异一目了然。

**目标用户**：三类用户并行支持：
- **自带 Key 用户**：开发者、研究者、内容创作者等重度用户，持有各厂商 API Key，追求低成本、高灵活性的多模型对比
- **体验用户**：无各厂商 API Key 的普通用户，前往 [cloudrouter.online](https://www.cloudrouter.online/) 注册并获取一个统一 Key，填入 ModelArena 后即可访问全部支持的模型，无需逐一申请各厂商账号
- **纯小白用户**：无任何 Key、零配置的用户；在浏览器中登录各模型官网（如 ChatGPT、Claude.ai、Gemini 等）后，Chrome 插件通过直连各模型 Web 版接口进行对话，不消耗 API 额度；仅限插件形态，网页版不支持此模式

**平台覆盖**：
- **网页版**：完整对话平台，主要使用场景
- **Chrome 插件**：Side Panel（初始形态）+ New Tab Page（放大模式），与网页版共享核心功能，UI 适配不同尺寸

---

## 2. 需求与用户故事

### 2.1 模型管理

| # | 用户故事 | 验收标准 |
|---|---------|---------|
| M1 | 作为**自带 Key 用户**，我想在设置页填写各厂商 API Key，以便接入对应模型 | Key 加密存储在 localStorage；保存后可立即在模型选择器中看到对应模型；删除 Key 后模型消失 |
| M2 | 作为**体验用户**，我想填写在 cloudrouter.online 注册的统一 Key，无需逐一申请各厂商账号 | 设置页提供"CloudRouter Key"专属输入框，附跳转注册链接；Key 保存后全部支持模型均可用；CloudRouter Key 与各厂商自填 Key 可共存，**用户自填 Key 优先** |
| M3 | 作为**纯小白用户**，我想在不配置任何 Key 的情况下体验多个模型的基础对话 | Chrome 插件检测到用户已在浏览器登录对应模型官网后，直连其 Web 接口进行对话；无 API 消耗；仅插件形态支持；未登录某模型时提示用户先前往官网登录 |
| M4 | 作为用户，我想在对话前选择 1 到 N 个模型 | 最多同时选择 6 个模型并排展示；选择 1 个时退化为单模型全宽对话 |

**首批支持厂商及默认模型列表**：

| 厂商 | 模型 ID | 展示名 |
|------|--------|-------|
| OpenAI | gpt-4o | GPT-4o |
| OpenAI | gpt-4o-mini | GPT-4o Mini |
| OpenAI | o3-mini | o3 Mini |
| Anthropic | claude-3-5-sonnet-20241022 | Claude 3.5 Sonnet |
| Anthropic | claude-3-7-sonnet-20250219 | Claude 3.7 Sonnet |
| Anthropic | claude-3-haiku-20240307 | Claude 3 Haiku |
| Google | gemini-2.0-flash | Gemini 2.0 Flash |
| Google | gemini-2.5-pro-preview | Gemini 2.5 Pro |
| 智谱 | glm-4 | GLM-4 |
| 智谱 | glm-4-flash | GLM-4 Flash |
| DeepSeek | deepseek-chat | DeepSeek V3 |
| DeepSeek | deepseek-reasoner | DeepSeek R1 |
| Moonshot（Kimi） | moonshot-v1-8k | Kimi 8k |
| Moonshot（Kimi） | moonshot-v1-32k | Kimi 32k |
| 阿里云（千问） | qwen-turbo | Qwen Turbo |
| 阿里云（千问） | qwen-plus | Qwen Plus |
| 阿里云（千问） | qwen-max | Qwen Max |

### 2.2 核心对话

| # | 用户故事 | 验收标准 |
|---|---------|---------|
| C1 | 作为用户，我想发送一条消息，所有选中模型同时开始回答 | 发送后各模型面板同时出现流式输出光标；各模型独立流式渲染，互不阻塞 |
| C2 | 作为用户，我想看到各模型回答实时流式出现，而非等待全部完成 | SSE/流式接口；各面板独立更新，延迟 < 300ms 首字符 |
| C3 | 作为用户，我想随时停止全部或单个模型的输出 | 面板级"停止"按钮 + 全局停止；停止后保留已输出内容 |
| C4 | 作为用户，我想在同一会话内进行多轮对话，每个模型保持独立上下文 | 每个模型维护独立的 messages 数组；上一轮所有模型的回答都会包含在下一轮各自的上下文中 |
| C5 | 作为用户，我想新建对话，清空当前会话 | 新建对话时清空所有模型面板及消息历史；已选模型保持不变 |

### 2.3 Prompt 输入

| # | 用户故事 | 验收标准 |
|---|---------|---------|
| P1 | 支持多行输入，Enter 发送，Shift+Enter 换行 | 文本框自动扩展高度，最大 160px；超出后滚动 |
| P2 | 支持设置 System Prompt（每个会话全局或每个模型独立） | 设置入口在对话头部；默认全局共享，可单独为某模型覆盖 |
| P3 | 支持 Prompt 模板收藏与快速插入 | 收藏后在输入框旁可快速选择插入；存储在 localStorage |

### 2.4 对话历史

| # | 用户故事 | 验收标准 |
|---|---------|---------|
| H1 | 对话自动保存到本地 IndexedDB | 每轮对话结束后自动保存；包含时间戳、使用的模型列表、完整消息 |
| H2 | 左侧边栏展示历史对话列表，支持搜索 | 按日期分组；关键词搜索高亮；支持重命名和删除 |
| H3 | 支持导出为 JSON / Markdown | 单条对话导出或批量导出 |

### 2.5 Chrome 插件特有

| # | 用户故事 | 验收标准 |
|---|---------|---------|
| CR1 | 点击工具栏图标打开 Side Panel | 使用 Chrome Side Panel API；宽度约 400px；展示完整多模型对话界面 |
| CR2 | Side Panel 内有"放大"按钮，点击后以 New Tab Page 形式展开 | 打开新标签页，URL 为 `chrome-extension://.../newtab.html`；布局切换为完整宽屏网格 |
| CR3 | 支持划词后右键"问 ModelArena"快捷唤起 | 右键菜单注入；选中文本作为预填内容进入输入框 |
| CR4 | 插件与网页版共享设置（API Key 等） | 插件设置页与网页版设置页数据结构一致，均存 localStorage（插件域） |

---

## 3. 功能验收清单

### MVP 阶段（P0）

- [ ] 用户可在设置页填写 OpenAI / Anthropic / Gemini / 智谱 / DeepSeek / Moonshot（Kimi）/ 阿里云（千问）API Key
- [ ] 首次进入时展示 CloudRouter Key 配置引导，附 cloudrouter.online 注册链接
- [ ] 填写 CloudRouter Key 后全部支持模型均可用，用户自填各厂商 Key 优先级更高
- [ ] Chrome 插件：检测用户浏览器登录态，已登录模型官网则支持零配置 Web 版接口对话
- [ ] 可选 1-6 个模型进行并发流式对话
- [ ] 各模型面板独立展示流式输出，支持 Markdown 渲染
- [ ] 支持多轮对话，各模型独立维护上下文
- [ ] 全局停止 / 单模型停止
- [ ] 对话历史自动存 IndexedDB，左侧栏可浏览/切换
- [ ] Chrome 插件：Side Panel 形态可用
- [ ] Chrome 插件：New Tab Page 放大模式可用

### P1 阶段（下一版本）

- [ ] Prompt 模板收藏与快速插入
- [ ] 对话导出（JSON / Markdown）
- [ ] System Prompt 支持（全局 + 模型级覆盖）
- [ ] 划词右键唤起插件
- [ ] 平台 Key 用量统计与限额提示（体验用户用量管理）

---

## 4. 技术约束

### 架构决策

| 项目 | 决策 | 原因 |
|------|------|------|
| 前端框架 | Next.js 14 (App Router) | 网页版 SSR/SSG 支持；与插件共享组件逻辑 |
| Chrome 插件 | Manifest V3 | Google 强制要求 |
| 插件构建 | Vite + CRXJS 或 WXT | 与 Next.js 共享 TypeScript 组件 |
| 流式通信（自带 Key） | 直接从浏览器调用各厂商 API | 无需后端，延迟最低 |
| 流式通信（CloudRouter Key） | 调用 cloudrouter.online 提供的统一 API，由该平台路由到各厂商 | Key 存用户本地，前端直连 cloudrouter.online，ModelArena 无需自建代理后端 |
| 流式通信（Web 版接口） | Chrome 插件 Content Script 注入目标页面，调用模型 Web 版接口 | 零 API 消耗；依赖用户浏览器登录态；仅插件形态支持 |
| 数据存储 | localStorage（配置 + API Key）+ IndexedDB（历史） | Key 轻量；历史数据量大需 IndexedDB |
| API Key 安全 | 所有 Key（自填 + CloudRouter）均 AES 加密存 localStorage；均由浏览器直接调用，ModelArena 后端不经手任何 Key | 用户数据不过 ModelArena 服务器 |
| 状态管理 | Zustand | 轻量，适合插件环境 |
| Markdown 渲染 | react-markdown + remark-gfm | 支持代码高亮、表格等 |

### Key 模式路由逻辑

```
请求发出时（浏览器直连，无需 ModelArena 后端）：
  if 该模型有用户自填的厂商 Key
    → 直连对应厂商 API（如 api.openai.com）
  else if 用户已配置 CloudRouter Key
    → 调用 cloudrouter.online 统一 API，由该平台路由到对应厂商
  else if 用户已在浏览器登录对应模型官网（仅 Chrome 插件形态）
    → 直连该模型 Web 版接口，零 API 消耗（Content Script 注入）
  else
    → 提示用户：填写厂商 Key、注册 CloudRouter Key，或登录对应模型官网
```

> **关键结论**：三种模式均无需 ModelArena 自建后端代理，架构保持纯前端。Web 版接口模式仅 Chrome 插件可用（依赖浏览器登录态 + Content Script）。

### 直连 API 的 CORS 说明

- OpenAI / Anthropic / 智谱 / DeepSeek / Moonshot / 阿里云千问：均支持浏览器直连（CORS 允许，兼容 OpenAI Chat Completions 格式）
- Gemini：通过 `@google/generative-ai` SDK 直连
- CloudRouter（cloudrouter.online）：兼容 OpenAI Chat Completions 格式的统一 API，支持浏览器直连（CORS 已确认），可复用 `OpenAIProvider` 传入 cloudrouter.online 的 baseURL 实现
- Web 版接口（纯小白模式）：Chrome 插件通过 Content Script 注入 ChatGPT / Claude.ai / Gemini 等官网页面，与页面 DOM 或内部 API 交互；需逐一适配各模型官网结构，存在官网改版导致失效的风险
- Chrome 插件需在 `manifest.json` 中声明 `host_permissions`，包含 `https://www.cloudrouter.online/*` 及各模型官网域名

### 共享代码策略

```
packages/
  core/          # 共享：API 适配器、类型、Zustand store、hooks
  web/           # Next.js 网页版
  extension/     # Chrome 插件（Vite + WXT）
```

---

## 5. 排除项（MVP 不做）

- 用户登录 / 账号系统（后续版本，平台 Key 限额管理时再引入）
- 对话历史云同步（后续版本）
- 平台 Key 计费 / 充值系统（cloudrouter.online 平台侧负责，ModelArena 不涉及）
- 移动端 App
- 模型参数调节（temperature 等）暴露给用户（P1）
- 多语言国际化
- 自定义模型（OpenAI Compatible 自定义 endpoint）——P1 考虑

---

## 6. 下一步

**推荐执行路径**：

```bash
# 会话2：进入规范驱动开发
/devagent:dev-spec-dev model-arena-core --skip-requirements
```

**实施优先级建议**：
1. `packages/core` — Provider 接口 + 7 个厂商适配器 + CloudRouter 适配器 + Key 路由逻辑
2. 网页版布局 — ArenaGrid 并排面板 + InputBar
3. 设置页：厂商 Key 管理 + CloudRouter Key 配置（含注册引导链接）
4. IndexedDB 历史存储层
5. Chrome 插件 Side Panel + New Tab 双模态
