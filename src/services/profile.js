import { countUserMessages, getUserName, setUserName } from "../db.js";

const NAME_PATTERNS = [
  /(?:my name is|i am|i'm|im|call me|name is|this is)\s+([a-zA-Z][a-zA-Z' -]{0,30})/i,
  /(?:update|change) my name to\s+([a-zA-Z][a-zA-Z' -]{0,30})/i,
];

function formatName(value) {
  return value
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

const GREETINGS = new Set(["hi", "hello", "hey", "yo", "hola", "thanks", "ok", "okay", "bye"]);

function looksLikeName(content) {
  const text = content.trim();
  if (GREETINGS.has(text.toLowerCase())) return false;
  return /^[a-zA-Z][a-zA-Z' -]{1,30}$/.test(text) && text.split(/\s+/).length <= 2;
}

export function extractName(content) {
  const text = content.trim();

  for (const pattern of NAME_PATTERNS) {
    const match = text.match(pattern);
    if (match?.[1]) return formatName(match[1]);
  }

  return null;
}

export function syncProfileFromMessage(content) {
  const extracted = extractName(content);
  if (extracted) {
    setUserName(extracted);
    return { name: extracted, updated: true };
  }

  if (!getUserName() && countUserMessages() === 1 && looksLikeName(content)) {
    const name = formatName(content);
    setUserName(name);
    return { name, updated: true };
  }

  return { name: getUserName(), updated: false };
}
