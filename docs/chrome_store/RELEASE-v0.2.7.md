# ModelArena v0.2.7 发版说明

## 中文版

### 🎉 新功能

**📝 多模型回答总结**
- 在多模型并行对话面板右下角新增"总结"按钮
- 一键将所有模型的回答归纳为一份简明摘要
- 总结结果以右侧滑出抽屉形式展示，支持 Markdown 渲染
- 支持「复制全文」和「导出 PDF」（导出文件名自动取自总结标题）
- 总结生成期间，按钮上显示忙碌状态，对话进行中无法点击

**💬 单 Pane 独立追问**
- 鼠标悬停在任一模型回答面板时，底部出现向上箭头
- 点击箭头展开输入框，可对该模型单独追问，不影响其他模型
- 输入框最多展开 5 行，超过部分滚动；按 Enter 发送、Shift+Enter 换行、Esc 收起

**🐛 反馈建议**
- 左下角新增"反馈建议"按钮（与"配置 Key"并排各占一半）
- 弹窗支持纯文字反馈、拖拽/粘贴/上传图片（最多 6 张，单张 5MB）
- 提交后自动同步至飞书机器人 + Linear issue 跟踪系统
- 图片上传到 Linear CDN 后，issue 描述中内嵌 Markdown 图片，飞书消息附带可点击的图片链接

### 🔧 改进

**云端代理增强稳定性**
- DeepSeek、智谱清言（GLM）、千问 Web 直连改为通过 Cloudflare Worker 代理调用官方 API：
  - 不再依赖打开对应网页 / 登录
  - 不再依赖 Chrome host_permission 容易被吊销的脆弱机制
  - 流式响应直接透传，体验与直连无差异
- 总结功能默认采用智谱 GLM-4-Flash（速度快、上下文 128K）

**配置 Key 体验优化**
- 中转站 Base URL 示例从 `apiyi.com` 更新为 CloudRouter（`https://console.cloudrouter.online/v1`），帮助用户更快上手国内主流中转聚合服务

### 🐞 修复

- 修复 Kimi Web 直连在部分 Chrome 实例上因权限缓存失效导致的「Cannot access contents of the page」错误（v0.2.6 重打包 + manifest 调整）
- 修复多个模型并行回答时，总结按钮在所有模型完成响应前应不可点击的状态判定问题

### 🔐 权限变更

- 新增 `downloads` 权限：用于 PDF 导出
- 收紧 host_permissions：去除所有通配符子域，改为 22 个具体域名
- 新增代理域名：`model-summary.clouditera.online`、`modelarena-summary-proxy.kangkangli.workers.dev`

### 📦 下载

- Chrome 应用商店：https://chromewebstore.google.com/detail/modelarena/degkcjjofccakklpddnnlpkmgihmambo
- 开源代码：https://github.com/Clouditera/ModelArenaPro
- 离线安装包：[model-arenaextension-0.2.7-chrome.zip](../../model-arenaextension-0.2.7-chrome.zip)

---

## English Version

### 🎉 New Features

**📝 Multi-model Answer Summary**
- New "Summary" button at the bottom-right of the multi-pane chat view
- One click condenses all models' answers into a concise digest
- Summary is rendered as Markdown in a slide-out drawer panel
- Support for "Copy" and "Export PDF" (file name auto-derived from summary title)
- During summary generation the button shows a busy state and is unclickable while any model is still streaming

**💬 Per-Pane Follow-up**
- Hover any model's answer pane to reveal an up-arrow at the bottom
- Click to expand a dedicated composer for follow-up questions to that single model (other panes unaffected)
- The composer grows up to 5 lines (scrolls beyond); Enter to send, Shift+Enter for newline, Esc to dismiss

**🐛 Send Feedback**
- New "Send Feedback" button on the bottom-left (paired with "Configure Keys")
- Modal supports plain text + drag/paste/upload of up to 6 images (5MB each)
- On submit, feedback is automatically delivered to a Feishu bot AND filed as a Linear issue
- Images are uploaded to Linear's CDN and embedded as Markdown into the issue description; Feishu message includes clickable image URLs

### 🔧 Improvements

**Cloud Proxy Reliability**
- Web-direct connection for DeepSeek, Zhipu (GLM), and Qwen now goes through a Cloudflare Worker that calls each vendor's official API:
  - No longer needs the corresponding web page open / logged in
  - No longer relies on Chrome's fragile host-permission revocation behaviour
  - Streaming responses are pass-through; user experience matches direct API calls
- The Summary feature uses Zhipu GLM-4-Flash by default (fast, 128K context)

**Configure Keys UX**
- Relay-station Base URL placeholder switched from `apiyi.com` to CloudRouter (`https://console.cloudrouter.online/v1`) to better guide users toward a popular multi-vendor aggregator

### 🐞 Bug Fixes

- Fixed Kimi web-direct mode failing with "Cannot access contents of the page" on some Chrome profiles due to permission cache invalidation (v0.2.6 rebuild + manifest adjustments)
- Fixed Summary button enable state when running multiple models in parallel — it now correctly disables until every pane has finished streaming

### 🔐 Permissions Changes

- New `downloads` permission: for PDF export
- Tightened host_permissions: removed all wildcard sub-domains, replaced with 22 explicit domains
- Added proxy domains: `model-summary.clouditera.online`, `modelarena-summary-proxy.kangkangli.workers.dev`

### 📦 Download

- Chrome Web Store: https://chromewebstore.google.com/detail/modelarena/degkcjjofccakklpddnnlpkmgihmambo
- Source Code: https://github.com/Clouditera/ModelArenaPro
- Offline ZIP: [model-arenaextension-0.2.7-chrome.zip](../../model-arenaextension-0.2.7-chrome.zip)
