import assert from "node:assert/strict";
import { test } from "node:test";

test("mock provider package exposes source files for TypeScript test coverage", async () => {
  const fs = await import("node:fs/promises");
  const providerSource = await fs.readFile(new URL("../src/providers/mock-provider.ts", import.meta.url), "utf8");

  assert.match(providerSource, /class MockConversationProvider/);
  assert.match(providerSource, /Session not found/);
  assert.doesNotMatch(providerSource, /OPENAI_API_KEY/);
});
