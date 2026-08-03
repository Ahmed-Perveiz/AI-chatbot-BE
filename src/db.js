import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname, "..", "chat.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )
`);

export function listMessages(limit = 50) {
  return db
    .prepare(
      `SELECT id, role, content, created_at AS createdAt
       FROM messages
       ORDER BY id ASC
       LIMIT ?`
    )
    .all(limit);
}

export function createMessage(role, content) {
  const result = db
    .prepare(`INSERT INTO messages (role, content) VALUES (?, ?)`)
    .run(role, content);

  return db
    .prepare(
      `SELECT id, role, content, created_at AS createdAt
       FROM messages WHERE id = ?`
    )
    .get(result.lastInsertRowid);
}

export function recentConversation(limit = 20) {
  return db
    .prepare(
      `SELECT role, content
       FROM messages
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(limit)
    .reverse();
}

export function clearMessages() {
  db.prepare("DELETE FROM messages").run();
}

export function getUserName() {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'user_name'").get();
  return row?.value || null;
}

export function setUserName(name) {
  db.prepare(
    `INSERT INTO settings (key, value) VALUES ('user_name', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(name);
}

export function countUserMessages() {
  return db.prepare("SELECT COUNT(*) AS count FROM messages WHERE role = 'user'").get().count;
}
