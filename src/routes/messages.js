import { Router } from "express";
import { clearMessages, listMessages } from "../db.js";
import { handleUserMessage } from "../services/message_handler.js";

export function createMessagesRouter(io) {
  const router = Router();

  router.get("/", (_req, res) => {
    res.json({ data: listMessages() });
  });

  router.delete("/", (_req, res) => {
    clearMessages();
    io.emit("messages:cleared");
    res.json({ data: { cleared: true } });
  });

  router.post("/", async (req, res) => {
    const content = req.body?.content?.trim();
    const mode = req.body?.mode === "action" ? "action" : "chat";

    if (!content) {
      return res.status(422).json({
        error: { message: "Content is required", details: { content: ["can't be blank"] } },
      });
    }

    try {
      const { userMessage, assistantMessage, action } = await handleUserMessage(content, mode);

      io.emit("message:created", { data: userMessage });
      io.emit("message:created", { data: assistantMessage, action });

      res.status(201).json({
        data: { user: userMessage, assistant: assistantMessage, action },
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        error: { message: "Failed to generate a response", details: error.message },
      });
    }
  });

  return router;
}
