import cors from "cors";
import express from "express";
import type { SendMessageRequest } from "@voice-talk/shared";
import { createConversationProvider } from "./providers/index.js";
import { ProviderError } from "./providers/types.js";

const app = express();
const provider = createConversationProvider();
const port = Number(process.env.PORT ?? 3001);

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true, provider: process.env.VOICE_PROVIDER ?? "mock" });
});

app.post("/sessions", async (_req, res, next) => {
  try {
    const session = await provider.createSession();
    res.status(201).json({ sessionId: session.id });
  } catch (error) {
    next(error);
  }
});

app.post("/sessions/:id/messages", async (req, res, next) => {
  try {
    const body = req.body as Partial<SendMessageRequest>;
    if (!body.content || typeof body.content !== "string") {
      res.status(400).json({ error: "content is required" });
      return;
    }
    if (body.mode !== "text" && body.mode !== "voice") {
      res.status(400).json({ error: "mode must be text or voice" });
      return;
    }

    const response = await provider.sendMessage(req.params.id, body.content.trim(), body.mode);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

app.post("/sessions/:id/end", async (req, res, next) => {
  try {
    const response = await provider.endSession(req.params.id);
    res.json(response);
  } catch (error) {
    next(error);
  }
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof ProviderError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }

  console.error(error);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(port, () => {
  console.log(`Voice Talk API listening on http://localhost:${port}`);
});
