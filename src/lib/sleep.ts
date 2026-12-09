/**
 * Perkiraan tidur dari kejadian layar nyala/mati (PRD §5.5).
 * Aturan yang sama dipakai di Kotlin (Sleep.kt) untuk notifikasi konfirmasi pagi; ubah keduanya bersamaan.
 *
 * - Rentang mati = dari layar mati sampai layar menyala lagi; nyala singkat (< 2 menit, mis. melihat jam) tidak memutus.
 * - Tidur malam = rentang mati terpanjang antara 20.00 kemarin dan 12.00 hari ini, minimal 2 jam.
 *   Bila rentang itu mulai setelah Subuh, ia tidur pagi.
 * - Tidur pagi = rentang mati ≥ 30 menit yang mulai setelah Subuh dan sebelum 11.00.
 */
import { addDays, atTime } from './days';

export type ScreenEvent = { at: number; on: boolean };
export type SleepEstimate = { startAt: number; endAt: number; kind: 'malam' | 'pagi' };

export const SHORT_WAKE_MS = 2 * 60_000;
export const NIGHT_MIN_MS = 2 * 60 * 60_000;
export const NAP_MIN_MS = 30 * 60_000;

/** Rentang layar mati yang sudah selesai (layar sudah menyala lagi) dalam [from, to). */
export function offIntervals(events: ScreenEvent[], from: number, to: number) {
  const sorted = [...events].sort((a, b) => a.at - b.at);
  const raw: { start: number; end: number }[] = [];
  let offAt: number | null = null;
  for (const e of sorted) {
    if (!e.on && offAt === null) offAt = e.at;
    else if (e.on && offAt !== null) {
      raw.push({ start: offAt, end: e.at });
      offAt = null;
    }
  }
  // gabungkan rentang yang dipisah nyala singkat
  const merged: { start: number; end: number }[] = [];
  for (const r of raw) {
    const last = merged[merged.length - 1];
    if (last && r.start - last.end < SHORT_WAKE_MS) last.end = r.end;
    else merged.push({ ...r });
  }
  return merged.filter((r) => r.end > from && r.start < to).map((r) => ({ start: Math.max(r.start, from), end: Math.min(r.end, to) }));
}

export function estimateNightSleep(events: ScreenEvent[], day: string, subuhAt: number): SleepEstimate | null {
  const from = atTime(addDays(day, -1), '20.00');
  const to = atTime(day, '12.00');
  const longest = offIntervals(events, from, to).reduce<{ start: number; end: number } | null>(
    (best, r) => (!best || r.end - r.start > best.end - best.start ? r : best),
    null,
  );
  if (!longest || longest.end - longest.start < NIGHT_MIN_MS) return null;
  return { startAt: longest.start, endAt: longest.end, kind: longest.start >= subuhAt ? 'pagi' : 'malam' };
}

export function findMorningNaps(events: ScreenEvent[], day: string, subuhAt: number): SleepEstimate[] {
  const until = atTime(day, '11.00');
  return offIntervals(events, subuhAt, atTime(day, '12.00'))
    .filter((r) => r.start >= subuhAt && r.start < until && r.end - r.start >= NAP_MIN_MS)
    .map((r) => ({ startAt: r.start, endAt: r.end, kind: 'pagi' as const }));
}
