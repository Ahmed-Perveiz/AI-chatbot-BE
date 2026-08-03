import { GoogleGenerativeAI } from "@google/generative-ai";
import OpenAI from "openai";
import { buildSystemPrompt } from "../config/prompt.js";
import { recentConversation } from "../db.js";

const FALLBACK_REPLIES = [
  "I'm AI Station. Add a GROQ_API_KEY to backend/.env for free AI responses.",
  "Thanks for your message. Get a free key at console.groq.com and add GROQ_API_KEY to .env.",
  "I'm running in demo mode. Set GROQ_API_KEY to connect to Groq.",
];

let gemini = null;
let groq = null;
let openai = null;

function cleanKey(value, placeholder) {
  const key = value?.trim();
  if (!key || key.includes(placeholder)) return null;
  return key;
}

function groqKey() {
  return cleanKey(process.env.GROQ_API_KEY, "your_groq_api_key");
}

function geminiKey() {
  return cleanKey(process.env.GEMINI_API_KEY, "your_gemini_api_key");
}

function openaiKey() {
  return cleanKey(process.env.OPENAI_API_KEY, "your_openai_api_key");
}

function provider() {
  if (groqKey()) return "groq";
  if (geminiKey()) return "gemini";
  if (openaiKey()) return "openai";
  return null;
}

function groqClient() {
  const key = groqKey();
  if (!key) return null;
  if (!groq) groq = new OpenAI({ apiKey: key, baseURL: "https://api.groq.com/openai/v1" });
  return groq;
}

function geminiClient() {
  const key = geminiKey();
  if (!key) return null;
  if (!gemini) gemini = new GoogleGenerativeAI(key);
  return gemini;
}

function openaiClient() {
  const key = openaiKey();
  if (!key) return null;
  if (!openai) openai = new OpenAI({ apiKey: key });
  return openai;
}

function fallbackReply(content, reason) {
  if (reason) return reason;
  const index = content.length % FALLBACK_REPLIES.length;
  return `${FALLBACK_REPLIES[index]} You said: "${content.slice(0, 120)}"`;
}

function apiErrorMessage(error, name) {
  const message = error?.message || "";
  if (message.includes("429") || message.includes("quota")) {
    return `${name} quota exceeded. Check your API plan and billing, then try again.`;
  }
  if (message.includes("401") || message.includes("API key")) {
    return `Invalid ${name} API key. Check backend/.env and restart the server.`;
  }
  return `${name} error: ${message}`;
}

function toGeminiHistory(messages) {
  const prior = messages.slice(0, -1).map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.content }],
  }));

  while (prior.length > 0 && prior[0].role === "model") prior.shift();

  const cleaned = [];
  for (const entry of prior) {
    if (cleaned.length === 0 && entry.role !== "user") continue;
    const last = cleaned.at(-1);
    if (!last || last.role !== entry.role) cleaned.push(entry);
  }

  if (cleaned.at(-1)?.role === "user") cleaned.pop();

  return cleaned;
}

async function streamChatCompletions(client, model, history, onChunk) {
  const stream = await client.chat.completions.create({
    model,
    messages: [{ role: "system", content: buildSystemPrompt() }, ...history],
    max_tokens: 1024,
    temperature: 0.7,
    stream: true,
  });

  let full = "";
  for await (const chunk of stream) {
    const token = chunk.choices[0]?.delta?.content || "";
    if (token) {
      full += token;
      onChunk(full);
    }
  }

  return full.trim();
}

async function typewriterStream(text, onChunk, delay = 10) {
  let full = "";
  for (const char of text) {
    full += char;
    onChunk(full);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  return text;
}

async function generateWithChatCompletions(client, model, history) {
  const completion = await client.chat.completions.create({
    model,
    messages: [{ role: "system", content: buildSystemPrompt() }, ...history],
    max_tokens: 1024,
    temperature: 0.7,
  });

  return completion.choices[0]?.message?.content?.trim();
}

async function generateWithGroq(history) {
  return generateWithChatCompletions(
    groqClient(),
    process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
    history
  );
}

async function generateWithOpenAI(history) {
  return generateWithChatCompletions(
    openaiClient(),
    process.env.OPENAI_MODEL || "gpt-4o-mini",
    history
  );
}

async function generateWithGemini(history) {
  const client = geminiClient();
  const model = client.getGenerativeModel({
    model: process.env.GEMINI_MODEL || "gemini-2.0-flash",
    systemInstruction: buildSystemPrompt(),
  });

  const last = history.at(-1);
  const prior = toGeminiHistory(history);

  if (prior.length === 0) {
    const result = await model.generateContent(last.content);
    return result.response.text().trim();
  }

  const chat = model.startChat({ history: prior });
  const result = await chat.sendMessage(last.content);
  return result.response.text().trim();
}

const GENERATORS = {
  groq: generateWithGroq,
  gemini: generateWithGemini,
  openai: generateWithOpenAI,
};

const PROVIDER_NAMES = {
  groq: "Groq",
  gemini: "Gemini",
  openai: "OpenAI",
};

export async function generateReply(userContent) {
  const active = provider();
  if (!active) return fallbackReply(userContent);

  const history = recentConversation(20).map((message) => ({
    role: message.role,
    content: message.content,
  }));

  try {
    const reply = await GENERATORS[active](history);
    return reply || fallbackReply(userContent);
  } catch (error) {
    const name = PROVIDER_NAMES[active];
    console.error(`${name} error:`, error.message);
    return fallbackReply(userContent, apiErrorMessage(error, name));
  }
}

export async function streamGenerateReply(userContent, onChunk) {
  const active = provider();

  const history = recentConversation(20).map((message) => ({
    role: message.role,
    content: message.content,
  }));

  const streamText = async (text) => {
    onChunk(text);
    return text;
  };

  if (!active) {
    const text = fallbackReply(userContent);
    await typewriterStream(text, onChunk);
    return text;
  }

  try {
    if (active === "groq") {
      const reply = await streamChatCompletions(
        groqClient(),
        process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        history,
        onChunk
      );
      return reply || fallbackReply(userContent);
    }

    if (active === "openai") {
      const reply = await streamChatCompletions(
        openaiClient(),
        process.env.OPENAI_MODEL || "gpt-4o-mini",
        history,
        onChunk
      );
      return reply || fallbackReply(userContent);
    }

    const reply = await GENERATORS[active](history);
    await typewriterStream(reply || fallbackReply(userContent), onChunk);
    return reply || fallbackReply(userContent);
  } catch (error) {
    const name = PROVIDER_NAMES[active];
    console.error(`${name} error:`, error.message);
    const text = fallbackReply(userContent, apiErrorMessage(error, name));
    await typewriterStream(text, onChunk);
    return text;
  }
}

export function aiProviderName() {
  return PROVIDER_NAMES[provider()] || "demo";
}
