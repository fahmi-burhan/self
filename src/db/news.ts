/**
 * Rekap berita (M5b, PRD §5.13): simpan rekap dari server/antrean Kotlin, penilaian, dan antrean kirim.
 * Ke server hanya dikirim ID berita + penilaian + alasan.
 */
import { and, asc, desc, eq, gte, inArray, isNull, lt } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { addDays, dayKey } from '@/lib/days';
import { cleanReasons, parseDigest, type NewsChoice, type NewsDigest, type NewsItem, type NewsReason, type ParsedRating } from '@/lib/news';

import UsageMonitor from '../../modules/usage-monitor';
import { db } from './client';
import { newRow } from './rows';
import { newsFeedback, newsItem } from './schema';

export const KEEP_NEWS_DAYS = 30;

export type NewsRow = NewsItem & { day: string; choice: NewsChoice | null; reasons: NewsReason[] };

/** Simpan rekap; berita yang sudah ada diperbarui (server bisa membuat ulang rekap hari itu). */
export function saveDigest(d: NewsDigest, now = Date.now()) {
  db.transaction((tx) => {
    const keep = d.items.map((i) => i.id);
    // rekap dibuat ulang: berita lama hari itu yang tidak ada lagi dihapus lunak
    const old = tx.select({ id: newsItem.id }).from(newsItem).where(and(eq(newsItem.day, d.day), isNull(newsItem.deletedAt))).all();
    for (const o of old) if (!keep.includes(o.id)) tx.update(newsItem).set({ deletedAt: now, updatedAt: now }).where(eq(newsItem.id, o.id)).run();
    for (const it of d.items) {
      const values = {
        day: d.day,
        rank: it.rank,
        category: it.category,
        title: it.title,
        summary: it.summary,
        url: it.url,
        sources: JSON.stringify(it.sources),
        outside: it.outside,
      };
      tx.insert(newsItem)
        .values({ ...newRow(now), id: it.id, ...values })
        .onConflictDoUpdate({ target: newsItem.id, set: { ...values, updatedAt: now, deletedAt: null } })
        .run();
    }
  });
}

/** Simpan penilaian (dari layar atau tombol notifikasi); yang lebih baru menang. Masuk antrean kirim. */
export function rateNews(itemId: string, choice: NewsChoice, reasons: string[] = [], at = Date.now()) {
  const clean = JSON.stringify(cleanReasons(choice, reasons));
  const cur = db.select().from(newsFeedback).where(eq(newsFeedback.itemId, itemId)).get();
  if (cur && cur.at > at) return;
  if (cur) {
    db.update(newsFeedback).set({ choice, reasons: clean, at, sentAt: null, updatedAt: at, deletedAt: null }).where(eq(newsFeedback.id, cur.id)).run();
  } else {
    db.insert(newsFeedback).values({ ...newRow(at), itemId, choice, reasons: clean, at }).run();
  }
}

/** Dari antrean kejadian Kotlin. */
export function importNews(digests: NewsDigest[], ratings: ParsedRating[]) {
  for (const d of digests) saveDigest(d);
  for (const r of ratings) rateNews(r.itemId, r.choice, [], r.at);
}

// ---------- server ----------

type Config = { url: string; token: string; enabled: boolean };

export function newsConfig(): Config {
  try {
    return UsageMonitor.getNewsConfig();
  } catch {
    return { url: '', token: '', enabled: false };
  }
}

async function call(path: string, init: RequestInit = {}) {
  const c = newsConfig();
  if (!c.url || !c.token) throw new Error('Alamat server atau token belum diisi.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    return await fetch(`${c.url}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { authorization: `Bearer ${c.token}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
    });
  } finally {
    clearTimeout(timer);
  }
}

/** Ambil rekap satu hari dari server. 'none' = belum ada rekap hari itu. */
export async function fetchDigest(day: string): Promise<'ok' | 'none'> {
  const res = await call(`/digest/${day}`);
  if (res.status === 404) return 'none';
  if (res.status === 401) throw new Error('Token ditolak server.');
  if (!res.ok) throw new Error(`Server menjawab ${res.status}.`);
  const d = parseDigest(await res.json());
  if (!d) throw new Error('Format rekap tidak dikenal.');
  saveDigest(d);
  return 'ok';
}

/** Kirim antrean penilaian. Diam bila server belum diatur atau tidak terjangkau (dicoba lagi nanti). */
export async function flushFeedback(): Promise<number> {
  const c = newsConfig();
  if (!c.url || !c.token) return 0;
  const rows = db.select().from(newsFeedback).where(isNull(newsFeedback.sentAt)).limit(200).all();
  if (rows.length === 0) return 0;
  try {
    const res = await call('/feedback', {
      method: 'POST',
      body: JSON.stringify({ items: rows.map((r) => ({ itemId: r.itemId, choice: r.choice, reasons: JSON.parse(r.reasons), at: r.at })) }),
    });
    if (!res.ok) return 0;
  } catch {
    return 0;
  }
  const now = Date.now();
  // hanya baris yang tidak berubah sejak dikirim
  for (const r of rows) db.update(newsFeedback).set({ sentAt: now }).where(and(eq(newsFeedback.id, r.id), eq(newsFeedback.at, r.at))).run();
  return rows.length;
}

/** Hapus berita lebih dari 30 hari (penilaiannya sudah tersimpan di server). */
export function pruneNews(today = dayKey()) {
  const cut = addDays(today, -KEEP_NEWS_DAYS);
  const old = db.select({ id: newsItem.id }).from(newsItem).where(lt(newsItem.day, cut)).all().map((r) => r.id);
  if (old.length === 0) return;
  db.delete(newsFeedback).where(and(inArray(newsFeedback.itemId, old), gte(newsFeedback.sentAt, 0))).run();
  db.delete(newsItem).where(lt(newsItem.day, cut)).run();
}

// ---------- baca ----------

export function useNewsDay(day: string): NewsRow[] | undefined {
  const items = useLiveQuery(
    db.select().from(newsItem).where(and(eq(newsItem.day, day), isNull(newsItem.deletedAt))).orderBy(asc(newsItem.rank)),
    [day],
  ).data;
  const ids = useMemo(() => (items ?? []).map((i) => i.id), [items]);
  const fb = useLiveQuery(db.select().from(newsFeedback).where(inArray(newsFeedback.itemId, ids.length ? ids : [''])), [ids.join(',')]).data;
  return useMemo(() => {
    if (!items) return undefined;
    const byItem = new Map((fb ?? []).map((f) => [f.itemId, f]));
    return items.map((i) => {
      const f = byItem.get(i.id);
      return {
        id: i.id,
        day: i.day,
        rank: i.rank,
        category: i.category,
        title: i.title,
        summary: i.summary,
        url: i.url,
        sources: JSON.parse(i.sources) as string[],
        outside: i.outside,
        choice: f?.choice ?? null,
        reasons: f ? (JSON.parse(f.reasons) as NewsReason[]) : [],
      };
    });
  }, [items, fb]);
}

/** Hari-hari yang punya rekap (untuk arsip), terbaru dulu. */
export function useNewsDays(): string[] {
  const rows = useLiveQuery(db.selectDistinct({ day: newsItem.day }).from(newsItem).where(isNull(newsItem.deletedAt)).orderBy(desc(newsItem.day))).data;
  return useMemo(() => (rows ?? []).map((r) => r.day), [rows]);
}
