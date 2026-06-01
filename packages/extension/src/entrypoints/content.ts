export default defineContentScript({
  matches: [
    'https://www.kimi.com/*',
    'https://kimi.com/*',
    'https://moonshot.cn/*',
    'https://chatglm.cn/*',
  ],
  runAt: 'document_idle',
  main() {
    // Kimi bridge
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg?.type === 'KIMI_BRIDGE_REQUEST') {
        handleKimiRequest(msg.prompt as string)
          .then(sendResponse)
          .catch(e => sendResponse({ error: String(e) }))
        return true
      }
    })

    // GLM stream relay: world:MAIN posts chunks via window.postMessage,
    // content script (isolated world) relays them to background
    if (location.hostname === 'chatglm.cn') {
      window.addEventListener('message', (event) => {
        if (event.source !== window) return
        if (event.data?.type === 'GLM_STREAM_CHUNK') {
          chrome.runtime.sendMessage(event.data).catch(() => {})
        }
      })
    }
  },
})

async function handleKimiRequest(userPrompt: string): Promise<{ content: string } | { error: string }> {
  const host = location.hostname
  if (!host.includes('kimi.com') && !host.includes('moonshot.cn')) {
    return { error: '当前页面不是 kimi.com，请先打开并登录 kimi.com' }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'text/event-stream',
  }

  try {
    const candidates = ['access_token', 'accessToken', 'token', 'userToken', 'kimi_token', 'auth_token']
    let token: string | null = null
    for (const k of candidates) {
      const v = localStorage.getItem(k)
      if (!v) continue
      try { token = (JSON.parse(v) as Record<string, string>).access_token ?? v } catch { token = v }
      break
    }
    if (!token) {
      for (let i = 0; i < localStorage.length; i++) {
        const v = localStorage.getItem(localStorage.key(i) ?? '') ?? ''
        if (v.startsWith('eyJ') && v.split('.').length >= 3) { token = v; break }
      }
    }
    if (token) headers['Authorization'] = `Bearer ${token}`
  } catch { /* ignore */ }

  const convResp = await fetch('/api/chat', {
    method: 'POST', credentials: 'include', headers,
    body: JSON.stringify({ name: 'New Chat', is_example: false }),
  })
  if (!convResp.ok) {
    const t = await convResp.text().catch(() => '')
    return { error: `创建会话失败 HTTP ${convResp.status}，请确认已登录 kimi.com。${t.slice(0, 80)}` }
  }
  const convData = await convResp.json()
  const convId: string = convData?.id ?? convData?.conv_id ?? ''
  if (!convId) return { error: `无法获取会话 ID，响应：${JSON.stringify(convData).slice(0, 80)}` }

  const streamResp = await fetch(`/api/chat/${convId}/completion/stream`, {
    method: 'POST', credentials: 'include', headers,
    body: JSON.stringify({
      messages: [{ role: 'user', content: userPrompt }],
      use_search: false,
      extend: { sidebar: true },
    }),
  })
  if (!streamResp.ok) {
    const t = await streamResp.text().catch(() => '')
    return { error: `流式请求失败 HTTP ${streamResp.status}。${t.slice(0, 80)}` }
  }

  let content = ''
  const reader = streamResp.body!.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  outer: while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const raw = line.slice(5).trim()
      if (!raw) continue
      try {
        const d = JSON.parse(raw)
        if (d.event === 'cmpl' && typeof d.text === 'string') content += d.text
        if (d.event === 'all_done') break outer
      } catch { /* ignore */ }
    }
  }

  if (!content) return { error: '未获取到内容，请确认已登录 kimi.com' }
  return { content }
}
