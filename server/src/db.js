import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
dotenv.config();
const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DATABASE_FILE
 ? path.resolve(process.cwd(), process.env.DATABASE_FILE)
 : process.env.RAILWAY_VOLUME_MOUNT_PATH
  ? path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'paisapath.sqlite')
  : path.join(here, '../paisapath.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const closeDb = () => {
 try { db.close(); } catch { /* already closed */ }
};
process.once('SIGINT', () => { closeDb(); process.exit(0); });
process.once('SIGTERM', () => { closeDb(); process.exit(0); });
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL, opening_balance REAL NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS transactions (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('income','expense','loan_given','loan_taken','investment','loan_repayment_received','loan_repayment_paid')),
 amount REAL NOT NULL CHECK(amount > 0), category TEXT NOT NULL, note TEXT DEFAULT '', person TEXT DEFAULT '',
 date TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS commitments (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 title TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'SIP', amount REAL NOT NULL CHECK(amount > 0),
 due_day INTEGER NOT NULL CHECK(due_day BETWEEN 1 AND 31), category TEXT DEFAULT '', active INTEGER NOT NULL DEFAULT 1,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS commitment_payments (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 commitment_id INTEGER NOT NULL REFERENCES commitments(id) ON DELETE CASCADE,
 month_key TEXT NOT NULL, paid_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(commitment_id, month_key)
);
`);
