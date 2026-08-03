import { handleUserMessageStream } from "../services/message_handler.js";

export function registerChatSocket(io) {
  io.on("connection", (socket) => {
    socket.on("message:send", async (payload, ack) => {
      const content = payload?.content?.trim();
      const mode = payload?.mode === "action" ? "action" : "chat";

      if (!content) {
        ack?.({ error: { message: "Content is required" } });
        return;
      }

      try {
        const result = await handleUserMessageStream(content, mode, (event, data, action) => {
          if (event === "user") {
            io.emit("message:created", { data });
            return;
          }

          if (event === "profile") {
            io.emit("profile:updated", { data: { name: data.name } });
            return;
          }

          if (event === "stream:start") {
            io.emit("message:stream:start");
            return;
          }

          if (event === "stream:chunk") {
            io.emit("message:stream:chunk", { content: data });
            return;
          }

          if (event === "stream:end") {
            io.emit("message:stream:end", { data });
            return;
          }

          if (event === "assistant") {
            io.emit("message:created", { data, action });
          }
        });

        ack?.({ data: result });
      } catch (error) {
        console.error(error);
        ack?.({ error: { message: "Failed to generate a response" } });
      }
    });
  });
}
