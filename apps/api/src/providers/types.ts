import type {
  ConversationMessage,
  MessageMode,
  SendMessageResponse
} from "@voice-talk/shared";

export interface VoiceSession {
  id: string;
  createdAt: string;
  endedAt?: string;
  messages: ConversationMessage[];
}

export interface ConversationProvider {
  createSession(): Promise<VoiceSession>;
  sendMessage(sessionId: string, content: string, mode: MessageMode): Promise<SendMessageResponse>;
  endSession(sessionId: string): Promise<{ sessionId: string; ended: boolean }>;
}

export class ProviderError extends Error {
  constructor(message: string, public statusCode = 500) {
    super(message);
  }
}
