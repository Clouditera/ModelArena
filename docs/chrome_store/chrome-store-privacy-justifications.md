# Chrome 商店「隐私权规范」填写内容（v0.2.7）

以下各项对应商店后台「隐私权规范」标签页中需要填写的字段，直接复制粘贴即可。

> v0.2.7 相对 v0.2.5 的主要变化：去除 `<all_urls>` 与 `contextMenus`，改为精确声明 22 个具体 host，新增 `downloads` 权限用于 PDF 导出。

---

## 1. 单一用途说明

ModelArena 的单一用途是**多模型并行对话对比**：用户在同一界面输入一个问题，扩展将其同时发送给用户选择的多个 AI 大模型（如 ChatGPT、Claude、Gemini、DeepSeek、智谱清言、Kimi 等），并将各模型的回答并排展示，帮助用户快速对比不同模型的回答质量与风格。所有功能均围绕这一核心目标设计——包括布局切换、模型选择、API Key 管理、对话历史，以及在多模型回答完成后调用同一总结模型对结果进行归纳的"总结"功能——均服务于"并行提问、对比回答、辅助决策"这一单一用途。

---

## 2. 远程代码使用理由

本扩展不加载、不执行任何远程代码。所有 JavaScript 脚本均在发布前完整打包在扩展安装包内，不使用 `eval()`、`new Function()`、动态 `<script>` 注入或任何从远程服务器拉取并执行代码的机制。扩展仅通过标准 `fetch` 向 AI 服务 API 发送网络请求以获取模型回答，这属于正常数据请求，而非远程代码执行。

---

## 3. 主机权限（host_permissions）使用理由

扩展声明的主机权限分为三类，全部用于"向 AI 服务发送对话请求并接收响应"这一核心功能：

**① AI API 端点（API Key 直连模式）**
用户在设置中填入对应厂商的 API Key 后，扩展将请求直接发送到下列官方 API 端点：
- `https://api.openai.com/*`
- `https://api.anthropic.com/*`
- `https://generativelanguage.googleapis.com/*`
- `https://api.deepseek.com/*`
- `https://api.moonshot.cn/*`
- `https://dashscope.aliyuncs.com/*`
- `https://open.bigmodel.cn/*`
- `https://api.minimaxi.com/*`
- `https://api.cloudrouter.online/*` 与 `https://console.cloudrouter.online/*`（中转聚合服务）

**② Web 直连模式所需域名（用户已登录账号的官方网页）**
当用户选择"Web 直连"模式时，扩展通过用户在浏览器中已登录的会话向下列服务发送对话请求：
- `https://chatgpt.com/*`、`https://chat.openai.com/*`
- `https://claude.ai/*`
- `https://gemini.google.com/*`
- `https://www.kimi.com/*`、`https://kimi.com/*`、`https://kimi.moonshot.cn/*`、`https://moonshot.cn/*`
- `https://tongyi.aliyun.com/*`、`https://chat.qwen.ai/*`
- `https://chatglm.cn/*`
- `https://chat.deepseek.com/*`

**③ 总结/反馈代理服务**
- `https://model-summary.clouditera.online/*`
- `https://modelarena-summary-proxy.kangkangli.workers.dev/*`

上述两个域名是部署在 Cloudflare Workers 上的轻量代理：用户使用"总结"和"反馈建议"功能时，请求经此代理转发给智谱 GLM 模型（生成总结）/飞书机器人 + Linear（同步反馈）。代理仅做请求转发与必要的鉴权签名，不存储任何用户消息或 API Key。

扩展不会访问或修改上述列表之外的任何网页。

---

## 4. activeTab 权限使用理由

`activeTab` 权限用于在用户点击扩展图标时，临时授权扩展访问当前活动标签页。该权限仅在用户主动点击扩展图标的瞬间生效，主要用于：在用户从某个 AI 网页主动打开 ModelArena 时，无需要求用户为每个标签页单独授权。扩展不会读取或修改页面 DOM 内容，仅用于建立与扩展界面的连接。

---

## 5. scripting 权限使用理由

`scripting` 权限用于支持 **Web 直连模式**。在该模式下，扩展需要向用户已登录的 AI 服务网页（如 chatgpt.com、claude.ai、chat.qwen.ai 等）注入内容脚本，借助页面已有的登录会话代理发送对话请求，从而实现无需 API Key 的免费直连。注入的脚本仅负责在扩展与 AI 服务页面之间传递消息（请求文本、响应流），不读取、不修改用户个人资料或与对话无关的页面内容。

---

## 6. storage 权限使用理由

`storage` 权限用于在本地持久化保存以下用户数据，确保关闭浏览器后配置和记录不丢失：

- 用户配置的 API Key（各厂商密钥，仅存储在用户本地浏览器 `chrome.storage.local` 中，不上传任何服务器）
- 中转站渠道配置（名称、Base URL、模型列表）
- 默认模型选择、界面布局偏好
- 本地对话历史记录（所有对话仅保存在用户设备上）

所有数据均存储在 Chrome 本地存储中，不涉及任何云同步、第三方存储或跨设备同步。

---

## 7. tabs 权限使用理由

`tabs` 权限用于以下功能：

**① 登录状态检测**：Web 直连模式下，扩展需检查用户是否已在 chatgpt.com、claude.ai 等 AI 服务网站的标签页中保持登录状态，以判断对应 Web 模型是否可用，并在未登录时提示用户跳转登录。

**② 打开 Arena 全屏界面**：用户点击扩展图标时，扩展通过 `tabs` API 创建新标签页打开全屏 Arena 界面。

扩展不会读取用户浏览页面的具体内容或 URL 历史，仅访问与上述两项功能直接相关的标签页元数据（URL、ID、激活状态）。

---

## 8. downloads 权限使用理由（v0.2.6 新增）

`downloads` 权限用于"导出 PDF"功能。当用户对多模型回答生成总结后，可点击"导出 PDF"按钮，将总结内容保存为本地 PDF 文件。该过程：
- 在浏览器内本地把内容渲染为 PDF（使用 jsPDF + html2canvas，纯客户端）
- 通过 `chrome.downloads.download()` 触发浏览器原生「另存为」对话框，由用户自主选择保存位置
- 不向任何远程服务上传文件内容

扩展不会主动下载任何文件，仅在用户明确点击"导出 PDF"按钮时触发一次下载操作。

---

## 9. 用户数据收集与共享声明

ModelArena **不收集、不存储、不出售任何用户个人信息**。具体说明：

- **API Key 与对话内容**：仅存储在用户本地浏览器中；
- **AI 服务请求**：由用户主动发起，直接发送至用户选择的 AI 服务厂商（受该厂商隐私政策约束），扩展开发者无法访问；
- **总结/反馈代理**：仅做转发，不记录请求体到任何持久化存储；
- **反馈功能**：用户主动点击"反馈建议"按钮提交时，扩展将用户填写的反馈文字和可选图片发送至飞书机器人和 Linear issue 跟踪系统（用于研发团队收集与改进），此过程对用户完全透明且仅在用户点击「提交」时执行。

详见隐私政策：https://github.com/Clouditera/ModelArenaPro/blob/main/PRIVACY.md
