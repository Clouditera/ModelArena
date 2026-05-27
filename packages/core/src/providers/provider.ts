import type { Message, ModelInfo, StreamChunk } from '../types/index'

export interface Provider {
  readonly name: string
  listModels(): ModelInfo[]
  chat(model: string, messages: Message[], signal?: AbortSignal): Promise<string>
  chatStream(
    model: string,
    messages: Message[],
    onChunk: (chunk: StreamChunk) => void,
    signal?: AbortSignal
  ): Promise<void>
}
