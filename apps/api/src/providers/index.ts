import { MockConversationProvider } from "./mock-provider.js";
import type { ConversationProvider } from "./types.js";

export function createConversationProvider(): ConversationProvider {
  const provider = process.env.VOICE_PROVIDER ?? "mock";

  if (provider !== "mock") {
    console.warn(`VOICE_PROVIDER=${provider} is not implemented yet. Falling back to mock.`);
  }

  return new MockConversationProvider();
}
