import { createMessage } from "../db.js";
import { resolveAction } from "./actions.js";
import { generateReply, streamGenerateReply } from "./chatbot.js";
import { syncProfileFromMessage } from "./profile.js";

export async function handleUserMessage(content, mode = "chat") {
  const userMessage = createMessage("user", content);
  const profile = syncProfileFromMessage(content);

  let reply;
  let action = null;

  if (mode === "action") {
    const result = resolveAction(content);
    reply = result.reply;
    action = result.action;
  } else {
    reply = await generateReply(content);
  }

  const assistantMessage = createMessage("assistant", reply);

  return { userMessage, assistantMessage, action, profile };
}

export async function handleUserMessageStream(content, mode, onEvent) {
  const userMessage = createMessage("user", content);
  const profile = syncProfileFromMessage(content);

  onEvent("user", userMessage);
  if (profile.updated) onEvent("profile", profile);

  if (mode === "action") {
    const result = resolveAction(content);
    const assistantMessage = createMessage("assistant", result.reply);
    onEvent("assistant", assistantMessage, result.action);
    return { userMessage, assistantMessage, action: result.action, profile };
  }

  onEvent("stream:start");
  const reply = await streamGenerateReply(content, (text) => onEvent("stream:chunk", text));
  const assistantMessage = createMessage("assistant", reply);
  onEvent("stream:end", assistantMessage);

  return { userMessage, assistantMessage, action: null, profile };
}
