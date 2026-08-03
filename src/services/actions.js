const COMMANDS = [
  {
    name: "Gmail",
    url: "https://mail.google.com",
    patterns: [/open\s+(my\s+)?gmail/i],
    reply: "Opening Gmail for you now.",
  },
  {
    name: "YouTube",
    url: "https://www.youtube.com",
    patterns: [/open\s+(my\s+)?youtube/i],
    reply: "Opening YouTube for you now.",
  },
  {
    name: "Google",
    url: "https://www.google.com",
    patterns: [/open\s+(my\s+)?google/i],
    reply: "Opening Google for you now.",
  },
  {
    name: "GitHub",
    url: "https://github.com",
    patterns: [/open\s+(my\s+)?github/i],
    reply: "Opening GitHub for you now.",
  },
  {
    name: "LinkedIn",
    url: "https://www.linkedin.com",
    patterns: [/open\s+(my\s+)?linkedin/i],
    reply: "Opening LinkedIn for you now.",
  },
  {
    name: "ChatGPT",
    url: "https://chatgpt.com",
    patterns: [/open\s+(my\s+)?chatgpt/i],
    reply: "Opening ChatGPT for you now.",
  },
];

const HELP_REPLY = `I'm in Action mode. Try commands like:
• "Open Gmail"
• "Open YouTube"
• "Open Google"
• "Open GitHub"`;

export function resolveAction(content) {
  const text = content.trim();

  for (const command of COMMANDS) {
    if (command.patterns.some((pattern) => pattern.test(text))) {
      return {
        reply: command.reply,
        action: { type: "open_url", url: command.url, label: command.name },
      };
    }
  }

  return { reply: HELP_REPLY, action: null };
}

export function listActions() {
  return COMMANDS.map(({ name, reply }) => ({ name, example: `Open ${name}` }));
}
