/**
 * Akses data untuk layar: hook live (ikut berubah saat data berubah) dan fungsi tulis.
 * Semua baca menyaring baris yang sudah dihapus (deleted_at terisi).
 */
import { and, asc, eq, gte, isNull, lt } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { dayBounds } from '@/lib/days';
import type { TimelineInput, TimelineItem } from '@/lib/timeline';

import { db } from './client';
import { newRow, softDelete } from './rows';
import { habit, habitLog, prayerLog, setting, sleepLog, usageSession } from './schema';

const DAY_MS = 24 * 60 * 60_000;

/** Semua data mentah yang menyentuh satu hari, untuk buildTimeline. */
export function useDayData(day: string): TimelineInput {
  const [start, end] = dayBounds(day);
  // Mulai sejak 24 jam sebelumnya agar tidur/sesi yang melewati tengah malam ikut terbaca.
  const from = start - DAY_MS;

  const habits = useLiveQuery(db.select().from(habit).where(isNull(habit.deletedAt)).orderBy(asc(habit.sortOrder)));
  const habitLogs = useLiveQuery(
    db.select().from(habitLog).where(and(isNull(habitLog.deletedAt), gte(habitLog.startAt, from), lt(habitLog.startAt, end))),
    [day],
  );
  const prayers = useLiveQuery(db.select().from(prayerLog).where(and(isNull(prayerLog.deletedAt), eq(prayerLog.day, day))), [day]);
  const sleeps = useLiveQuery(
    db.select().from(sleepLog).where(and(isNull(sleepLog.deletedAt), gte(sleepLog.endAt, start), lt(sleepLog.startAt, end))),
    [day],
  );
  const sessions = useLiveQuery(
    db.select().from(usageSession).where(and(isNull(usageSession.deletedAt), gte(usageSession.endAt, start), lt(usageSession.startAt, end))),
    [day],
  );

  return {
    habits: habits.data ?? [],
    habitLogs: habitLogs.data ?? [],
    prayers: prayers.data ?? [],
    sleeps: sleeps.data ?? [],
    sessions: sessions.data ?? [],
  };
}

export function useHabits() {
  return useLiveQuery(db.select().from(habit).where(isNull(habit.deletedAt)).orderBy(asc(habit.sortOrder))).data ?? [];
}

export function addHabitLog(input: { habitId: string; startAt: number; endAt?: number | null; note?: string | null }) {
  db.insert(habitLog)
    .values({ ...newRow(), habitId: input.habitId, startAt: input.startAt, endAt: input.endAt ?? null, note: input.note ?? null })
    .run();
}

const TABLES = { habit_log: habitLog, prayer_log: prayerLog, sleep_log: sleepLog, usage_session: usageSession } as const;

/** Hapus satu item linimasa (soft delete). */
export function deleteTimelineItem(item: Pick<TimelineItem, 'source' | 'id'>) {
  const table = TABLES[item.source];
  db.update(table).set(softDelete()).where(eq(table.id, item.id)).run();
}

// ---------- Pengaturan ----------

export function getSetting<T>(key: string, fallback: T): T {
  const row = db.select().from(setting).where(eq(setting.key, key)).get();
  return row ? (JSON.parse(row.value) as T) : fallback;
}

export function useSetting<T>(key: string, fallback: T): T {
  const { data } = useLiveQuery(db.select().from(setting).where(eq(setting.key, key)), [key]);
  const row = data?.[0];
  return row ? (JSON.parse(row.value) as T) : fallback;
}

export function setSetting(key: string, value: unknown) {
  const now = Date.now();
  const json = JSON.stringify(value);
  db.insert(setting)
    .values({ ...newRow(now), key, value: json })
    .onConflictDoUpdate({ target: setting.key, set: { value: json, updatedAt: now } })
    .run();
}
