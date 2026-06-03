import type { CreateSessionResponse, MessageMode, SendMessageResponse } from "@voice-talk/shared";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";

export async function createSession(): Promise<string> {
  const response = await fetch(`${API_URL}/sessions`, { method: "POST" });
  if (!response.ok) {
    throw new Error("Failed to create session");
  }
  const body = (await response.json()) as CreateSessionResponse;
  return body.sessionId;
}

export async function sendMessage(
  sessionId: string,
  content: string,
  mode: MessageMode
): Promise<SendMessageResponse> {
  const response = await fetch(`${API_URL}/sessions/${sessionId}/messages`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, mode })
  });

  if (!response.ok) {
    throw new Error("Failed to send message");
  }

  return (await response.json()) as SendMessageResponse;
}

export async function endSession(sessionId: string): Promise<void> {
  await fetch(`${API_URL}/sessions/${sessionId}/end`, { method: "POST" });
}
