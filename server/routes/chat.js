import { Router } from "express";
import { demoStore } from "../lib/demoStore.js";
import {
  route,
  object,
  text,
  RequestError,
  notFound,
} from "../lib/validation.js";
import { userId } from "../services/profile.js";
import { getContext, addHistory } from "../services/localContext.js";
import { refineOutfitChat } from "../services/aiEngine.js";
const router = Router();
const sessions = () =>
  demoStore
    .list("chat_sessions", userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
router.get(
  "/sessions",
  route((_req, res) => res.json({ sessions: sessions() })),
);
router.get(
  "/sessions/:id",
  route((req, res) => {
    const session = sessions().find((s) => s.id === req.params.id);
    if (!session) notFound("Chat session not found");
    res.json({ session });
  }),
);
router.post(
  "/message",
  route(async (req, res) => {
    const body = object(req.body),
      message = text(body.message, "Message", 1000);
    if (!message) throw new RequestError("Message required");
    const { wardrobe, memory, history } = getContext();
    const epoch = demoStore.epoch();
    let session = body.sessionId
      ? sessions().find((s) => s.id === body.sessionId)
      : null;
    if (body.sessionId && !session) notFound("Session not found");
    if (session?.messages.length >= 200)
      throw new RequestError("Start a new chat; this session is full.");
    const lastOutfit = body.lastOutfit?.id
      ? history
          .flatMap((h) => h.outfits || [])
          .find((o) => o.id === body.lastOutfit.id)
      : undefined;
    const reply = await refineOutfitChat(message, wardrobe, memory, lastOutfit);
    demoStore.assertEpoch(epoch);
    // Another request may have appended messages while the reply was pending.
    if (body.sessionId) {
      session = sessions().find((s) => s.id === body.sessionId);
      if (!session) notFound("Session not found");
      if (session.messages.length >= 200)
        throw new RequestError("Start a new chat; this session is full.");
    }
    const now = new Date().toISOString();
    const messages = [
      { role: "user", content: message, timestamp: now },
      {
        role: "assistant",
        content: reply.content,
        outfits: reply.outfits,
        timestamp: now,
      },
    ];
    const id = session?.id || crypto.randomUUID();
    demoStore.batch(() => {
      if (session)
        demoStore.update(
          "chat_sessions",
          id,
          { messages: [...session.messages, ...messages], updatedAt: now },
          userId,
        );
      else
        demoStore.insert("chat_sessions", {
          id,
          user_id: userId,
          title: message.slice(0, 60),
          messages,
          createdAt: now,
          updatedAt: now,
        });
      addHistory({
        type: "chat",
        sessionId: id,
        preview: message,
        outfits: reply.outfits,
      });
    });
    res.json({ sessionId: id, messages, memory });
  }),
);
export default router;
