import type { Provider } from '@model-arena/core'
import type { Message, ModelInfo, StreamChunk } from '@model-arena/core'
import { WEB_MODELS } from '@model-arena/core'
import type { WebChatChunk, WebChatRequest, WebAbortRequest } from '@model-arena/core'

export class WebBridgeProvider implements Provider {
  readonly name = 'web'

  listModels(): ModelInfo[] { return WEB_MODELS }

  async chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string> {
    let result = ''
    await this.chatStream(model, messages, (chunk) => {
      if (!chunk.done) result += chunk.delta
    }, signal)
    return result
  }

  async chatStream(
    model: string,
    messages: Message[],
    onChunk: (chunk: StreamChunk) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const requestId = crypto.randomUUID()

    return new Promise((resolve, reject) => {
      const listener = (msg: unknown) => {
        const chunk = msg as WebChatChunk
        if (chunk.type !== 'WEB_CHAT_CHUNK' || chunk.requestId !== requestId) return

        if (chunk.error) {
          chrome.runtime.onMessage.removeListener(listener)
          reject(new Error(chunk.error))
          return
        }
        if (chunk.done) {
          chrome.runtime.onMessage.removeListener(listener)
          onChunk({ modelId: model, delta: '', done: true })
          resolve()
          return
        }
        if (chunk.text) {
          onChunk({ modelId: model, delta: chunk.text, done: false })
        }
      }

      chrome.runtime.onMessage.addListener(listener)

      const req: WebChatRequest = {
        type: 'WEB_CHAT_REQUEST',
        requestId,
        modelId: model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
      }
      chrome.runtime.sendMessage(req).catch((err) => {
        chrome.runtime.onMessage.removeListener(listener)
        reject(err)
      })

      signal?.addEventListener('abort', () => {
        chrome.runtime.onMessage.removeListener(listener)
        const abort: WebAbortRequest = { type: 'WEB_ABORT_REQUEST', requestId }
        chrome.runtime.sendMessage(abort).catch(() => {})
        reject(new DOMException('Aborted', 'AbortError'))
      })
    })
  }
}
