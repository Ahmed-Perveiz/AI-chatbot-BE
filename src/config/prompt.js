import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getUserName } from "../db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROMPT_PATH = path.join(__dirname, "system_prompt.txt");

const DEFAULT_PROMPT =
  "You are AI Station, a knowledgeable assistant that answers any question clearly and helpfully.";

export function systemPrompt() {
  if (process.env.CHATBOT_SYSTEM_PROMPT?.trim()) {
    return process.env.CHATBOT_SYSTEM_PROMPT.trim();
  }

  try {
    return fs.readFileSync(PROMPT_PATH, "utf8").trim() || DEFAULT_PROMPT;
  } catch {
    return DEFAULT_PROMPT;
  }
}

export function buildSystemPrompt() {
  const base = systemPrompt();
  const name = getUserName();

  if (name) {
    return `${base}

The user's name is ${name}. Always address them by name naturally in every reply — for example "Hi ${name}" or "${name}, here's the answer...".`;
  }

  return `${base}

You do not know the user's name yet. If the user has not told you their name, warmly ask for their name first before helping with other topics. Keep that ask short and friendly.`;
}
