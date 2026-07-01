# ModelArena v0.2.8 发版说明

## 中文版

### 🎉 新功能

**📋 复制全部对话**
- 对话面板顶部新增图标按钮，悬停显示「复制全部对话」提示
- 一键复制该模型面板下的全部用户提问与模型回答（含流式中的临时文本），按角色分段拼接

**💬 Markdown 富文本渲染**
- 所有模型回答均按 Markdown 格式渲染：标题、段落、列表、加粗、斜体、链接、表格、引用、分隔线
- 三反引号围栏代码块支持语言标签与一键复制
- 屏蔽 4 空格缩进被误识别为代码块的场景（`- `\`短线（1个月）……\`` 之类的普通列表不再被套上灰底）
- 内联反引号退化为普通文本，避免 GPT 常见的非代码引号造成视觉噪声

**🖱 统一悬浮提示 (Tooltip)**
- 复制、导出 PDF、停止、重试、反馈、复制全部对话、复制最近对话、渠道操作等所有按钮改用统一的深色气泡提示
- 使用 Portal 渲染避免被面板容器裁剪
- 布局切换图标本身足够直观，去除多余提示

### 🔧 改进

**流式期间不再抢滚动**
- 大模型输出时如果用户滚上去查看历史内容，不再被强制拉回底部
- 用户重新滚回底部则自动恢复"粘底"跟随
- 切换/加载已有对话时无条件回到底部

**Web 直连报错文案更友好**
- Claude、Gemini、Kimi、GLM、DeepSeek 等 Web 直连模式的报错统一为"请先在浏览器中打开并登录 xxx / 请刷新 xxx 页面后重试"
- 原始 HTTP 状态码与响应体只输出到控制台，避免用户看到晦涩细节

**左下角按钮排版**
- "反馈建议"缩短为"反馈"，与"配置 Key"等宽平铺，避免文字换行

### 🐞 修复

- 修复 GPT 常见的非代码内容被 4 空格缩进误识别为代码块的问题
- 修复 v0.2.7 中"停止"按钮 tooltip 缺失、气泡按钮 hover 有时不弹的问题

### 📦 下载

- Chrome 应用商店：https://chromewebstore.google.com/detail/modelarena/degkcjjofccakklpddnnlpkmgihmambo
- 开源代码：https://github.com/Clouditera/ModelArenaPro
- 离线安装包：[model-arenaextension-0.2.8-chrome.zip](../../model-arenaextension-0.2.8-chrome.zip)

---

## English Version

### 🎉 New Features

**📋 Copy Entire Conversation**
- New icon button at the top of each model pane, hover shows "Copy entire conversation"
- One click copies every user prompt and model reply in that pane (including any streaming text), grouped by role

**💬 Rich Markdown Rendering**
- Model answers are rendered as Markdown: headings, paragraphs, lists, bold/italic, links, tables, blockquotes, dividers
- Triple-backtick fenced code blocks show language label and a copy button
- 4-space indentation is no longer misinterpreted as an indented code block (e.g. `- \`一个月建议\`` style list items stay as plain text)
- Inline backticks fall back to plain text to avoid noisy grey pills around GPT's non-code quotes

**🖱 Unified Tooltips**
- Copy / Export PDF / Stop / Retry / Feedback / Copy all / Copy latest / channel management etc. now share one dark-bubble tooltip
- Rendered via portal to avoid clipping by pane containers
- Layout switcher icons are self-explanatory — extra tooltips removed

### 🔧 Improvements

**No More Forced Scroll-to-Bottom During Streaming**
- If you scroll up to read earlier content while a model is streaming, the pane no longer yanks you back down
- Scrolling back to the bottom re-enables auto-follow
- Switching / loading a conversation still jumps to the newest reply

**Friendlier Web-direct Error Messages**
- Web-direct errors for Claude / Gemini / Kimi / GLM / DeepSeek now say "please open and log in to xxx / please refresh xxx and retry"
- Raw HTTP status and response bodies remain in the DevTools console for diagnostics

**Sidebar Layout**
- "反馈建议" shortened to "反馈" so it lines up 50/50 with "配置 Key" without wrapping

### 🐞 Bug Fixes

- Fixed non-code content being wrongly turned into indented code blocks when GPT prefaced list items with 4+ spaces
- Fixed missing / occasionally non-firing hover tooltips introduced in v0.2.7

### 📦 Download

- Chrome Web Store: https://chromewebstore.google.com/detail/modelarena/degkcjjofccakklpddnnlpkmgihmambo
- Source Code: https://github.com/Clouditera/ModelArenaPro
- Offline ZIP: [model-arenaextension-0.2.8-chrome.zip](../../model-arenaextension-0.2.8-chrome.zip)
