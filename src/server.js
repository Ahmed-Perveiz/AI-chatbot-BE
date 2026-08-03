import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import { createMessagesRouter } from "./routes/messages.js";
import { createProfileRouter } from "./routes/profile.js";
import { registerChatSocket } from "./socket/chat.js";
import { aiProviderName } from "./services/chatbot.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env") });

const app = express();
const httpServer = createServer(app);
const port = process.env.PORT || 3001;
const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";

const io = new Server(httpServer, {
  cors: { origin: corsOrigin, methods: ["GET", "POST"] },
});

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    data: { status: "ok", service: "AI Station Chatbot", provider: aiProviderName() },
  });
});

app.use("/api/messages", createMessagesRouter(io));
app.use("/api/profile", createProfileRouter(io));

registerChatSocket(io);

httpServer.listen(port, () => {
  console.log(`AI Station Chatbot API listening on http://localhost:${port} (${aiProviderName()} mode)`);
});
