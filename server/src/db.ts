/** Database server (better-sqlite3). Tabel dibuat saat dibuka; skema kecil, tanpa alat migration. */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import Database from 'better-sqlite3';

export type DB = Database.Database;

export function openDb(path: string): DB {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS article (
      id INTEGER PRIMARY KEY,
      url TEXT NOT NULL UNIQUE,
      source_id TEXT NOT NULL,
      source_name TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      snippet TEXT NOT NULL,
      published_at INTEGER NOT NULL,
      fetched_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS article_fetched_idx ON article (fetched_at);

    CREATE TABLE IF NOT EXISTS digest (
      day TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      model TEXT,
      ai INTEGER NOT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      note TEXT
    );

    CREATE TABLE IF NOT EXISTS digest_item (
      id TEXT PRIMARY KEY,
      day TEXT NOT NULL REFERENCES digest(day) ON DELETE CASCADE,
      rank INTEGER NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      url TEXT NOT NULL,
      sources TEXT NOT NULL,
      outside INTEGER NOT NULL,
      article_ids TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS digest_item_day_idx ON digest_item (day, rank);

    CREATE TABLE IF NOT EXISTS feedback (
      item_id TEXT PRIMARY KEY REFERENCES digest_item(id) ON DELETE CASCADE,
      choice TEXT NOT NULL,
      reasons TEXT NOT NULL,
      at INTEGER NOT NULL,
      received_at INTEGER NOT NULL
    );
  `);
  return db;
}

/** Hapus artikel mentah lebih dari 30 hari (rekap dan penilaian tetap disimpan). */
export function pruneArticles(db: DB, now = Date.now()) {
  db.prepare('DELETE FROM article WHERE fetched_at < ?').run(now - 30 * 24 * 3600_000);
}
