// Background <-> Arena 页面之间的消息协议
export interface WebChatRequest {
  type: 'WEB_CHAT_REQUEST'
  requestId: string
  modelId: string
  messages: { role: string; content: string }[]
  conversationId?: string
}

export interface WebChatChunk {
  type: 'WEB_CHAT_CHUNK'
  requestId: string
  text?: string
  done?: boolean
  error?: string
  conversationId?: string
}

export interface WebLoginStatus {
  type: 'WEB_LOGIN_STATUS'
  modelId: string
  loggedIn: boolean
}

export interface WebLoginStatusRequest {
  type: 'WEB_LOGIN_STATUS_REQUEST'
  modelId: string
}

export interface WebAbortRequest {
  type: 'WEB_ABORT_REQUEST'
  requestId: string
}

export type WebBridgeMessage =
  | WebChatRequest
  | WebChatChunk
  | WebLoginStatus
  | WebLoginStatusRequest
  | WebAbortRequest
