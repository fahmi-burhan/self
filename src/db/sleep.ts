/**
 * Tidur (perkiraan dari layar + konfirmasi) dan puasa sunnah (pengingat + niat).
 */
import { and, asc, desc, eq, gte, isNull, lt } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { addDays, atTime, dayBounds, dayKey } from '@/lib/days';
import { upcomingFastingDays } from '@/lib/hijri';
import type { ParsedFast, ParsedScreen, ParsedSleep } from '@/lib/monitor';
import { prayerTimes } from '@/lib/prayer';
import { estimateNightSleep } from '@/lib/sleep';

import UsageMonitor from '../../modules/usage-monitor';
import { db } from './client';
import { getSetting } from './data';
import { FAST_HABIT_KEY } from './seed';
import type { SavedPlace } from './prayer';
import { newRow } from './rows';
import { habit, habitLog, screenEvent, sleepLog } from './schema';

const KEEP_SCREEN_DAYS = 30;

export function importScreens(screens: ParsedScreen[]) {
  for (const s of screens) db.insert(screenEvent).values({ ...newRow(), ...s }).onConflictDoNothing().run();
  if (screens.length) {
    const cutoff = Date.now() - KEEP_SCREEN_DAYS * 24 * 60 * 60_000;
    db.delete(screenEvent).where(lt(screenEvent.at, cutoff)).run();
  }
}

/** Tidur yang tumpang tindih dengan rentang dan jenis yang sama. */
function overlappingSleep(startAt: number, endAt: number, kind: 'malam' | 'pagi' | 'siang') {
  return db
    .select()
    .from(sleepLog)
    .where(and(isNull(sleepLog.deletedAt), eq(sleepLog.kind, kind), lt(sleepLog.startAt, endAt), gte(sleepLog.endAt, startAt)))
    .get();
}

/** Simpan tidur; menggantikan perkiraan yang tumpang tindih (jenis sama). */
export function saveSleep(s: { startAt: number; endAt: number; kind: 'malam' | 'pagi' | 'siang'; source: 'estimasi' | 'terkonfirmasi' | 'manual' }, replaceId?: string) {
  const now = Date.now();
  const existing = replaceId ? { id: replaceId } : overlappingSleep(s.startAt, s.endAt, s.kind);
  if (existing) db.update(sleepLog).set({ ...s, updatedAt: now }).where(eq(sleepLog.id, existing.id)).run();
  else db.insert(sleepLog).values({ ...newRow(now), ...s }).run();
}

export function importSleeps(sleeps: ParsedSleep[]) {
  for (const s of sleeps) saveSleep(s);
}

/** Jawaban pengingat puasa: "niat" dicatat sebagai kebiasaan Puasa sunnah di hari itu. */
export function importFasts(fasts: ParsedFast[]) {
  const fastId = getSetting<string | null>(FAST_HABIT_KEY, null);
  const puasa = fastId ? db.select().from(habit).where(and(isNull(habit.deletedAt), eq(habit.id, fastId))).get() : undefined;
  if (!puasa) return;
  for (const f of fasts) {
    if (f.choice !== 'niat') continue;
    const [start, end] = dayBounds(f.day);
    const already = db
      .select()
      .from(habitLog)
      .where(and(isNull(habitLog.deletedAt), eq(habitLog.habitId, puasa.id), gte(habitLog.startAt, start), lt(habitLog.startAt, end)))
      .get();
    if (!already) db.insert(habitLog).values({ ...newRow(), habitId: puasa.id, startAt: atTime(f.day, '04.00'), endAt: null, note: 'niat' }).run();
  }
}

function subuhAt(day: string) {
  const place = getSetting<SavedPlace | null>('prayerPlace', null);
  return place ? prayerTimes(place, day, getSetting('prayerCorrection', 0)).subuh : atTime(day, '04.30');
}

/**
 * Setelah pukul 12.00, bila tidur malam hari ini belum ada (tidak dikonfirmasi),
 * simpan perkiraan dari kejadian layar sebagai "estimasi". Juga untuk kemarin bila terlewat.
 */
export function ensureNightEstimates(now = Date.now()) {
  const today = dayKey(now);
  for (const day of [addDays(today, -1), today]) {
    if (now < atTime(day, '12.00')) continue;
    const from = atTime(addDays(day, -1), '20.00');
    const to = atTime(day, '12.00');
    const has = db
      .select()
      .from(sleepLog)
      .where(and(isNull(sleepLog.deletedAt), lt(sleepLog.startAt, to), gte(sleepLog.endAt, from)))
      .get();
    if (has) continue;
    const events = db.select().from(screenEvent).where(and(gte(screenEvent.at, from - 60 * 60_000), lt(screenEvent.at, to + 60 * 60_000))).orderBy(asc(screenEvent.at)).all();
    const est = estimateNightSleep(events, day, subuhAt(day));
    if (est) saveSleep({ ...est, source: 'estimasi' });
  }
}

/** Kirim pengingat puasa 14 hari ke depan ke Kotlin (alarm pukul 20.00 malam sebelumnya). */
export function pushReminders() {
  const enabled = getSetting('fastReminder', true);
  const correction = getSetting('hijriCorrection', 0);
  const today = dayKey();
  const list = upcomingFastingDays(addDays(today, 1), 14, correction).map((d) => ({
    day: d.day,
    reason: d.reason,
    at: atTime(addDays(d.day, -1), '20.00'),
  }));
  UsageMonitor.setReminders(JSON.stringify(list), enabled);
}

/** Tidur malam terakhir yang berakhir hari ini atau kemarin (untuk ubin Beranda). */
export function useLastNight(day = dayKey()) {
  const [, end] = dayBounds(day);
  const from = atTime(addDays(day, -1), '12.00');
  return (
    useLiveQuery(
      db
        .select()
        .from(sleepLog)
        .where(and(isNull(sleepLog.deletedAt), eq(sleepLog.kind, 'malam'), gte(sleepLog.endAt, from), lt(sleepLog.endAt, end)))
        .orderBy(desc(sleepLog.endAt)),
      [day],
    ).data?.[0] ?? null
  );
}

/** Jumlah tidur pagi hari ini. */
export function useMorningNapCount(day = dayKey()) {
  const [start, end] = dayBounds(day);
  return (
    useLiveQuery(db.select().from(sleepLog).where(and(isNull(sleepLog.deletedAt), eq(sleepLog.kind, 'pagi'), gte(sleepLog.startAt, start), lt(sleepLog.startAt, end))), [day]).data
      ?.length ?? 0
  );
}
