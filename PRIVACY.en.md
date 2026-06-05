# Privacy Policy

**Product**: ModelArena (Web app and Chrome browser extension)
**Last updated**: June 5, 2026

ModelArena (the "Tool") is a client-side application for comparing multiple large language models side by side. We take your privacy seriously. This policy explains how the Tool handles your data.

**In one sentence**: The Tool has no backend server of its own to collect or store your data. Your API keys and conversation history are stored only in your own browser, and requests are sent directly from your device to the model providers you choose.

---

## 1. How the Tool Works

The Tool is a **local-first application with no backend of its own**:

- The API keys, conversation history, and preferences you enter are all stored locally in your own browser.
- Requests to model providers are made **directly** by your browser or extension (or through a CloudRouter gateway that you configure yourself).
- We do not operate any server that collects, stores, or analyzes your personal data.

---

## 2. What Data We Process and Where It Is Stored


| Data type            | Examples                                                                                                          | Storage location                                                                  | Uploaded to our servers? |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------ |
| API keys             | Keys for OpenAI / Anthropic / Google Gemini / Zhipu GLM / DeepSeek / Moonshot (Kimi) / Alibaba Qwen / CloudRouter | Web: browser `localStorage` (key `model-arena`) Extension: `chrome.storage.local` | **No**                   |
| Conversation content | Your prompts and the models' responses                                                                            | Same as above (local)                                                             | **No**                   |
| Preferences          | Selected models, UI settings, etc.                                                                                | Same as above (local)                                                             | **No**                   |


> **A note on "encryption"**: The data above is kept in local storage on your device and is **not additionally encrypted by default**, at the same protection level as local storage used by other websites in your browser. Do not store your API keys on public or untrusted devices. You can clear this data at any time from the settings page, or via your browser's/extension's data-clearing features.

---

## 3. Data Flow: Where Your Data Goes

When you start a conversation, your data is sent **directly from your device to the third-party providers you choose** in order to obtain model responses. The Tool acts only as a local client and does not retain this data in between.

Third parties that may receive your data include (depending on what you enable):

- **Model providers**: OpenAI, Anthropic, Google, Zhipu, DeepSeek, Moonshot, Alibaba, etc. Your prompts and conversation history are sent to them to generate responses.
- **CloudRouter (optional)**: If you use a CloudRouter unified key, requests are routed through [cloudrouter.online](https://www.cloudrouter.online/) to the corresponding model provider.
- **Web direct-connect mode (a specific feature of the extension/web app)**: If you use "direct connect to an official web account" mode (e.g., connecting directly to the ChatGPT web app), the Tool reads your login cookies for the corresponding site (e.g., `chatgpt.com`) and forwards them through a locally running Next.js proxy to that official site in order to reuse your existing session. These cookies are used only to complete the request and are not collected or retained by us.

How these third parties handle your data is governed by **their own privacy policies** and is outside the scope of this policy. We recommend reviewing the privacy terms of the relevant providers.

---

## 4. What We Do Not Do

- ❌ We do not collect, upload, or sell your API keys or conversation content.
- ❌ We do not operate an account system; no registration is required to use the Tool.
- ❌ We do not embed third-party ads, behavioral tracking, or analytics SDKs (such as Google Analytics).
- ❌ We do not store any of your personal data on our servers (because we do not operate such servers).

---

## 5. Chrome Extension Permissions

The Chrome extension may request the following permissions solely to enable its core features:

- `storage`: to save your API keys and settings locally.
- Side Panel / New Tab permissions: to provide both side-panel and new-tab usage modes.
- Access to specific sites (when web direct-connect mode is enabled): to read your login session on the corresponding site in order to reuse your account, processed locally only.

The extension does not collect your browsing history or any data unrelated to its features in the background.

---

## 6. Data Security and Your Control

- You have full control over your data: you can clear your API keys and conversation history from the **settings page** at any time.
- Uninstalling the extension or clearing your browser's site data will delete all data the Tool stored locally.
- Because data is stored locally, please keep your device secure to prevent unauthorized access by others.

---

## 7. Children's Privacy

The Tool is intended for developers and general adult users. It is not directed at children under 13 and does not knowingly collect personal information from children.

---

## 8. Changes to This Policy

We may update this policy from time to time. Material changes will be reflected by updating the "Last updated" date at the top of this document and noting them in the project repository. Your continued use of the Tool indicates your acceptance of the updated policy.

---

## 9. Contact

- **Operator**: 北京云起无垠科技有限公司
- **Contact email**: [KrautzNilceia@gmail.com](mailto:KrautzNilceia@gmail.com)
- **Repository**: [https://github.com/Clouditera/ModelArena](https://github.com/Clouditera/ModelArena)

If you have any questions about this privacy policy, please contact us at the email above.

---

*The Tool is an open-source / local-first client and does not provide a hosted service. You are responsible for any data arising from your deployment or use of the Tool.*