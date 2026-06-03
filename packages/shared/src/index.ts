export type MessageRole = "user" | "assistant" | "system";
export type MessageMode = "text" | "voice";
export type MessageStatus = "pending" | "complete" | "error";

export interface ConversationMessage {
  id: string;
  role: MessageRole;
  content: string;
  mode: MessageMode;
  status: MessageStatus;
  createdAt: string;
}

export interface CreateSessionResponse {
  sessionId: string;
}

export interface SendMessageRequest {
  content: string;
  mode: MessageMode;
}

export interface SendMessageResponse {
  message: ConversationMessage;
  reply: ConversationMessage;
}

export interface EndSessionResponse {
  sessionId: string;
  ended: boolean;
}

export interface ApiErrorResponse {
  error: string;
}
