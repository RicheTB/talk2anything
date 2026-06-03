import type { ConversationMessage, MessageMode, SendMessageResponse } from "@voice-talk/shared";
import { ProviderError, type ConversationProvider, type VoiceSession } from "./types.js";

const voiceReplies = [
  "我听到了。这个 Mock 会话会模拟实时语音回复，后续可以替换成真实模型。",
  "收到你的语音输入。现在我会用简短回应保持对话节奏。",
  "这是一条模拟语音回复，接口已经为真实供应商预留。"
];

const textReplies = [
  "我明白了。第一版会先保持轻量，方便你验证聊天体验。",
  "好的，这条回复来自 Mock Provider，没有调用外部 AI 服务。",
  "收到。你可以继续输入文字，也可以切换到语音通话状态。"
];

export class MockConversationProvider implements ConversationProvider {
  private sessions = new Map<string, VoiceSession>();
  private replyIndex = 0;

  async createSession(): Promise<VoiceSession> {
    const session: VoiceSession = {
      id: createId("session"),
      createdAt: new Date().toISOString(),
      messages: []
    };

    this.sessions.set(session.id, session);
    return session;
  }

  async sendMessage(sessionId: string, content: string, mode: MessageMode): Promise<SendMessageResponse> {
    const session = this.getActiveSession(sessionId);
    const now = new Date().toISOString();
    const message: ConversationMessage = {
      id: createId("msg"),
      role: "user",
      content,
      mode,
      status: "complete",
      createdAt: now
    };
    const reply: ConversationMessage = {
      id: createId("msg"),
      role: "assistant",
      content: this.nextReply(mode),
      mode,
      status: "complete",
      createdAt: new Date().toISOString()
    };

    session.messages.push(message, reply);
    return { message, reply };
  }

  async endSession(sessionId: string): Promise<{ sessionId: string; ended: boolean }> {
    const session = this.getSession(sessionId);
    session.endedAt = new Date().toISOString();
    return { sessionId, ended: true };
  }

  private getSession(sessionId: string): VoiceSession {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new ProviderError("Session not found", 404);
    }
    return session;
  }

  private getActiveSession(sessionId: string): VoiceSession {
    const session = this.getSession(sessionId);
    if (session.endedAt) {
      throw new ProviderError("Session already ended", 410);
    }
    return session;
  }

  private nextReply(mode: MessageMode): string {
    const pool = mode === "voice" ? voiceReplies : textReplies;
    const reply = pool[this.replyIndex % pool.length];
    this.replyIndex += 1;
    return reply;
  }
}

function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}
