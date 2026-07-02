# ModelArena v0.2.9 发版说明

## 中文版

### 🎉 新功能

**⚙️ 总结功能全面可配置**
- 侧栏「配置 Key」按钮更名为「配置」，配置页新增 Tab 结构：
  - **渠道配置**：延续原有的中转 Key 配置
  - **总结配置**：一处集中管理"范围 + 风格"
- **总结范围**：可选「最近对话」或「多轮对话」（收集本议题全部消息作为输入）
- **总结风格**：默认 / 角色定制 / 裁决式 / 自定义 四选一
  - 角色定制：填写「你是…」与「请你…方面进行总结」两栏
  - 裁决式：从时效性 / 相关性 / 全面性等维度打分并推荐最佳回答
  - 自定义：完全自由的指令 textarea
- 用户配置保存在本机，会作为规则拼装到提示词交给总结模型

**🎚 裁决式评分维度可自定义**
- 「总结配置」→ 选择「裁决式」时展开维度编辑器：
  - 每条维度含名称、说明、权重（1-10 步进）
  - 支持增删、上移下移，最多 8 条，至少保留 1 条
  - 一键「恢复默认」回到内置三条（时效性 / 相关性 / 全面性）
  - 说明字段会随维度传给模型，权重会作为加权总分依据

**💾 总结结果缓存**
- 首次点击「总结」正常生成，之后同一话题再次打开抽屉时**秒出缓存结果**，底部状态显示"已完成（缓存）"
- 顶栏新增「刷新」按钮，一键忽略缓存重新生成
- LRU 策略默认缓存 20 条，超过后自动淘汰最早的
- 缓存跟随 `chrome.storage.local` 持久化，浏览器重启后仍可命中
- 对话追加/切换会话 / 修改总结配置都会触发 miss 重新生成

**🔀 总结抽屉「模式」快捷入口**
- 抽屉顶栏原「切换模式」精简为「模式」，点击弹出下拉：
  - 范围 2 选 1、风格 4 选 1
  - 选定后即写入设置作为下次默认，并立即以新配置重跑
  - 切到角色/自定义但对应字段为空时，会提示到配置页补全

### 🔧 改进

- 抽屉宽度增加 80px（最小 440px），长回答更易读
- 「导出 PDF」按钮文案简化为「导出」
- 左侧历史对话不再显示 tooltip 气泡，改为鼠标悬停时浅灰底 hover 反馈
- 侧栏「反馈建议」缩短为「反馈」，与「配置」按钮 50/50 平铺，避免文字换行
- 布局切换图标本身直观，去除多余 tooltip

### 🐞 修复

- 「复制最近对话」按钮补齐 tooltip 提示
- 修复部分场景下 hover 提示因合成事件顺序偶尔不弹的问题
- 修复 GPT 常见的非代码文本被 4 空格缩进误识别为代码块的问题

### 📦 下载

- Chrome 应用商店：https://chromewebstore.google.com/detail/modelarena/degkcjjofccakklpddnnlpkmgihmambo
- 开源代码：https://github.com/Clouditera/ModelArenaPro
- 离线安装包：[model-arenaextension-0.2.9-chrome.zip](../../model-arenaextension-0.2.9-chrome.zip)

---

## English Version

### 🎉 New Features

**⚙️ Summary Made Fully Configurable**
- Sidebar button "Configure Key" is renamed to **Configure**; the settings page now has tabs:
  - **Channels**: existing relay key setup
  - **Summary**: a single place to tune scope and style
- **Scope**: **Latest** (only the most recent answer per pane) or **Multi-turn** (all messages in this topic)
- **Style**: **Default / Role / Judge / Custom**
  - *Role*: fill in "You are ..." and "Focus on ..."
  - *Judge*: score models on timeliness / relevance / completeness (or your own metrics) and recommend the best one
  - *Custom*: a free-form instruction textarea
- Your choices are stored locally and injected as instructions when calling the summary model.

**🎚 Custom Judge Metrics**
- Selecting **Judge** in the Summary tab expands a metric editor:
  - Each metric has a name, description and weight (1-10)
  - Add / remove / reorder up to 8 metrics; at least one must remain
  - **Reset to defaults** restores the built-in three (timeliness / relevance / completeness)
  - Descriptions are appended to the prompt; weights drive the final weighted total

**💾 Summary Result Caching**
- First click on Summary generates normally; reopening the drawer on the same topic returns the cached result instantly (footer shows "Completed (cache)").
- A new **Refresh** button in the header forces regeneration bypassing the cache.
- LRU keeps up to 20 entries; older ones are evicted automatically.
- Cache is persisted via `chrome.storage.local` and survives browser restarts.
- Cache misses on new messages, conversation switches, or any change to the summary config.

**🔀 One-click "Mode" in the Summary Drawer**
- The former "Switch Mode" button is renamed to **Mode** and opens a compact dropdown:
  - 2 scope options and 4 style options
  - Confirming persists the choice as the new default and immediately regenerates with it
  - If you pick Role / Custom without filling in the required fields, you'll get a hint to complete them in Settings

### 🔧 Improvements

- Drawer width increased by 80px (min 440px) for better readability of long answers
- "Export PDF" button label shortened to **Export**
- History list no longer shows tooltips; instead uses a light gray hover feedback
- Sidebar "Send Feedback" shortened to **Feedback**, sharing 50/50 space with **Configure** so labels no longer wrap
- Layout switch icons are self-explanatory — extra tooltips removed

### 🐞 Bug Fixes

- Added missing tooltip for the "Copy latest reply" button
- Fixed hover tooltips occasionally not showing due to synthetic event ordering
- Fixed non-code text (e.g. 4-space-indented list items from GPT) being wrongly rendered as code blocks

### 📦 Download

- Chrome Web Store: https://chromewebstore.google.com/detail/modelarena/degkcjjofccakklpddnnlpkmgihmambo
- Source Code: https://github.com/Clouditera/ModelArenaPro
- Offline ZIP: [model-arenaextension-0.2.9-chrome.zip](../../model-arenaextension-0.2.9-chrome.zip)
