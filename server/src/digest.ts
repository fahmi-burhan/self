/** Membuat rekap harian: ambil RSS → simpan → kelompokkan → pilih (AI atau cadangan) → simpan rekap. */
import { randomUUID } from 'node:crypto';

import { selectFallback, selectWithClaude, type Selected } from './ai.js';
import { clusterArticles, pickCandidates, type Article } from './cluster.js';
import type { Config } from './config.js';
import { pruneArticles, type DB } from './db.js';
import { buildProfile, readFeedback } from './profile.js';
import { fetchFeed, type FeedItem } from './rss.js';
import { SOURCES, type Source } from './sources.js';

export type Log = (msg: string) => void;

/** Ambil semua sumber; sumber yang gagal dicatat dan dilewati. */
export async function collect(db: DB, log: Log, sources: Source[] = SOURCES, fetcher = fetchFeed, now = Date.now()) {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO article (url, source_id, source_name, category, title, snippet, published_at, fetched_at)
     VALUES (@url, @sourceId, @sourceName, @category, @title, @snippet, @publishedAt, @fetchedAt)`,
  );
  const results = await Promise.allSettled(sources.map((s) => fetcher(s)));
  let added = 0;
  db.transaction(() => {
    results.forEach((r, i) => {
      if (r.status === 'rejected') {
        log(`sumber ${sources[i].id} gagal: ${(r.reason as Error)?.message ?? r.reason}`);
        return;
      }
      for (const it of r.value as FeedItem[]) {
        added += insert.run({ ...it, publishedAt: it.publishedAt || now, fetchedAt: now }).changes;
      }
    });
  })();
  return added;
}

/** Artikel 36 jam terakhir yang belum pernah masuk rekap hari lain (rekap ulang hari yang sama boleh memakainya lagi). */
export function freshArticles(db: DB, now = Date.now(), day = ''): Article[] {
  const since = now - 36 * 3600_000;
  const used = new Set<number>();
  for (const row of db.prepare(`SELECT article_ids FROM digest_item WHERE day >= date(?, 'unixepoch', '-4 days') AND day <> ?`).all(Math.floor(now / 1000), day) as { article_ids: string }[]) {
    for (const id of JSON.parse(row.article_ids) as number[]) used.add(id);
  }
  const rows = db
    .prepare(
      `SELECT id, source_name AS sourceName, category, title, snippet, url, published_at AS publishedAt
       FROM article WHERE published_at >= ? AND published_at <= ? + 3600000`,
    )
    .all(since, now) as Article[];
  return rows.filter((a) => !used.has(a.id));
}

export type DigestItem = { id: string; rank: number; category: string; title: string; summary: string; url: string; sources: string[]; outside: boolean };
export type Digest = { day: string; createdAt: number; ai: boolean; items: DigestItem[] };

function save(db: DB, day: string, selected: Selected[], meta: { ai: boolean; model?: string; inputTokens?: number; outputTokens?: number; note?: string }, now: number) {
  db.transaction(() => {
    db.prepare('DELETE FROM digest WHERE day = ?').run(day);
    db.prepare('INSERT INTO digest (day, created_at, model, ai, input_tokens, output_tokens, note) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
      day,
      now,
      meta.model ?? null,
      meta.ai ? 1 : 0,
      meta.inputTokens ?? 0,
      meta.outputTokens ?? 0,
      meta.note ?? null,
    );
    const ins = db.prepare(
      'INSERT INTO digest_item (id, day, rank, category, title, summary, url, sources, outside, article_ids) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    selected.forEach((s, i) => {
      const sources = [...new Set(s.cluster.articles.map((a) => a.sourceName))];
      ins.run(randomUUID(), day, i + 1, s.cluster.category, s.title, s.summary, s.cluster.articles[0].url, JSON.stringify(sources), s.outside ? 1 : 0, JSON.stringify(s.cluster.articles.map((a) => a.id)));
    });
  })();
}

export type BuildDeps = { select?: typeof selectWithClaude; collectFn?: typeof collect; now?: number };

export async function buildDigest(db: DB, config: Config, day: string, log: Log, deps: BuildDeps = {}): Promise<Digest> {
  const now = deps.now ?? Date.now();
  const added = await (deps.collectFn ?? collect)(db, log);
  log(`rekap ${day}: ${added} artikel baru`);
  const clusters = clusterArticles(freshArticles(db, now, day));
  const candidates = pickCandidates(clusters, config.maxCandidates);
  if (candidates.length === 0) throw new Error('Tidak ada kandidat berita (semua sumber gagal?).');

  const profile = buildProfile(readFeedback(db, 90, now));
  let selected: Selected[];
  let meta: Parameters<typeof save>[3];
  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY);
  try {
    if (!hasKey && !deps.select) throw new Error('ANTHROPIC_API_KEY belum diisi');
    const r = await (deps.select ?? selectWithClaude)(candidates, profile, config.model, { baseURL: config.aiBaseUrl || undefined });
    selected = r.items;
    meta = { ai: true, model: r.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens };
    log(`rekap ${day}: AI memilih ${selected.length} dari ${candidates.length} kandidat (${r.inputTokens} token masuk, ${r.outputTokens} keluar)`);
  } catch (e) {
    selected = selectFallback(candidates);
    meta = { ai: false, note: (e as Error).message };
    log(`rekap ${day}: memakai cadangan tanpa AI (${(e as Error).message})`);
  }
  save(db, day, selected, meta, now);
  pruneArticles(db, now);
  return readDigest(db, day)!;
}

export function readDigest(db: DB, day: string): Digest | null {
  const d = db.prepare('SELECT day, created_at, ai FROM digest WHERE day = ?').get(day) as { day: string; created_at: number; ai: number } | undefined;
  if (!d) return null;
  const items = (
    db.prepare('SELECT id, rank, category, title, summary, url, sources, outside FROM digest_item WHERE day = ? ORDER BY rank').all(day) as (Omit<DigestItem, 'sources' | 'outside'> & {
      sources: string;
      outside: number;
    })[]
  ).map((r) => ({ ...r, sources: JSON.parse(r.sources) as string[], outside: r.outside === 1 }));
  return { day: d.day, createdAt: d.created_at, ai: d.ai === 1, items };
}
