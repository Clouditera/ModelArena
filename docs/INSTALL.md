# ModelArena 安装指南

ModelArena 是一款 Chrome 浏览器扩展，支持多个主流大模型同屏并行对话，方便快速对比不同模型的回答效果。

---

## 安装方式

### 方式一：开发者模式手动安装（推荐）

**第一步：下载发布包**

从 [GitHub Releases](https://github.com/Clouditera/ModelArena/releases) 下载最新的 `ModelArena-chrome-extension.zip`，解压到本地任意目录（如 `~/ModelArena-extension/`）。

**第二步：打开 Chrome 扩展管理页**

在 Chrome 地址栏输入：
```
chrome://extensions
```

**第三步：开启开发者模式**

点击页面右上角的「开发者模式」开关，将其打开。

**第四步：加载扩展**

点击「加载已解压的扩展程序」，在弹出的文件选择框中，选择解压后的 `chrome-mv3` 文件夹（即包含 `manifest.json` 的那一层目录）。

**第五步：确认安装**

安装成功后，Chrome 工具栏会出现 ModelArena 图标（M）。点击图标即可打开主界面。

---

### 方式二：从源码构建

适合开发者或需要定制功能的用户。

**环境要求**

- Node.js 18+
- npm 9+

**构建步骤**

```bash
# 克隆仓库
git clone https://github.com/Clouditera/ModelArena.git
cd ModelArena

# 安装依赖
npm install

# 构建扩展
cd packages/extension
npm run build
```

构建完成后，产物位于 `packages/extension/.output/chrome-mv3/`，按方式一的第二步起加载即可。

---

## 初始配置

### Web 直连模式（无需 API Key）

ModelArena 支持直接调用已登录的网页版大模型，无需任何 API Key。

1. 打开 ModelArena，点击左侧「**Web 直连**」按钮切换到 Web 直连模式
2. 确保在 Chrome 中已打开并登录以下对应网站：

| 模型 | 需要登录的网站 |
|------|--------------|
| ChatGPT | https://chatgpt.com |
| Claude | https://claude.ai |
| Gemini | https://gemini.google.com |
| Kimi | https://www.kimi.com |
| 通义千问 | https://chat.qwen.ai |

3. 直接在底部输入框输入问题，所有面板同步响应

> 注意：智谱清言 (GLM) Web 直连功能尚在开发中，暂不可用。

---

### API Key 模式

点击左下角「**配置 Key**」按钮，在设置页面填入对应厂商的 API Key。

| 厂商 | 获取 Key 地址 |
|------|-------------|
| OpenAI | https://platform.openai.com/api-keys |
| Anthropic | https://console.anthropic.com/settings/keys |
| Google Gemini | https://aistudio.google.com/apikey |
| DeepSeek | https://platform.deepseek.com/api_keys |
| Moonshot (Kimi) | https://platform.moonshot.cn/console/api-keys |
| 阿里云 (Qwen) | https://bailian.console.aliyun.com |
| 智谱 AI (GLM) | https://open.bigmodel.cn/usercenter/apikeys |

配置完成后点击「保存」，对应模型即变为可用状态。

---

## 使用说明

### 界面布局

```
┌──────────┬──────────────────────────────────────┐
│  新对话   │                                      │
│  Web直连  │         多模型对话面板               │
│  布局切换 │                                      │
│          │                                      │
│  历史对话 │                                      │
│  记录列表 │                                      │
│          │                                      │
│  配置Key  ├──────────────────────────────────────┤
└──────────┤          底部输入框                   │
           └──────────────────────────────────────┘
```

### 主要功能

| 功能 | 说明 |
|------|------|
| 多路并行 | 支持 1 / 2 / 4 / 6 宫格布局，同一问题同时发给多个模型 |
| 模式切换 | 左侧边栏一键切换 Web 直连 / API Key 两种模式 |
| 模型切换 | 点击面板左上角模型名称，可从下拉菜单更换模型 |
| 停止/重试 | 面板右上角支持停止流式输出或重新生成 |
| 复制回答 | 回答完成后点击「复制」按钮复制全文 |
| 历史对话 | 每次对话自动保存，左侧列表最多显示 10 条，点击可复现 |
| 删除历史 | 鼠标悬停历史记录时，点击右侧 × 删除单条记录 |

---

## 常见问题

**Q：Web 直连模式没有响应怎么办？**

确认对应网站已在 Chrome 中登录，且网络可正常访问该网站。首次使用时浏览器会弹出权限请求，需点击「允许」。

**Q：API Key 配置后模型仍显示灰色不可用？**

检查 Key 是否填写正确，保存后刷新页面重试。部分厂商新注册的 Key 需要几分钟才能生效。

**Q：安装后点击图标没有反应？**

在 `chrome://extensions` 页面确认扩展已启用，若仍有问题可尝试移除后重新加载。

---

## 反馈与贡献

- 问题反馈：https://github.com/Clouditera/ModelArena/issues
- 项目主页：https://github.com/Clouditera/ModelArena
