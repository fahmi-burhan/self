/**
 * Akses data untuk layar: hook live (ikut berubah saat data berubah) dan fungsi tulis.
 * Semua baca menyaring baris yang sudah dihapus (deleted_at terisi).
 */
import { and, asc, desc, eq, gte, isNull, lt } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { dayBounds } from '@/lib/days';
import type { TimelineInput, TimelineItem } from '@/lib/timeline';

import { db } from './client';
import { newRow, softDelete } from './rows';
import { appRule, habit, habitLog, monitorGap, prayerLog, setting, sleepLog, usageSession } from './schema';

const DAY_MS = 24 * 60 * 60_000;

/** Semua data mentah yang menyentuh satu hari, untuk buildTimeline. */
export function useDayData(day: string): TimelineInput {
  const [start, end] = dayBounds(day);
  // Mulai sejak 24 jam sebelumnya agar tidur/sesi yang melewati tengah malam ikut terbaca.
  const from = start - DAY_MS;

  // Termasuk kebiasaan yang sudah dihapus: catatan lamanya tetap tampil dengan namanya.
  const habits = useLiveQuery(db.select().from(habit).orderBy(asc(habit.sortOrder)));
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
  const gaps = useLiveQuery(
    db.select().from(monitorGap).where(and(isNull(monitorGap.deletedAt), gte(monitorGap.endAt, start), lt(monitorGap.startAt, end))),
    [day],
  );

  return {
    habits: habits.data ?? [],
    habitLogs: habitLogs.data ?? [],
    prayers: prayers.data ?? [],
    sleeps: sleeps.data ?? [],
    sessions: sessions.data ?? [],
    gaps: gaps.data ?? [],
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

const TABLES = { habit_log: habitLog, prayer_log: prayerLog, sleep_log: sleepLog, usage_session: usageSession, monitor_gap: monitorGap } as const;

/** Hapus satu item linimasa (soft delete), termasuk semua potongan sesi yang digabung. */
export function deleteTimelineItem(item: Pick<TimelineItem, 'source' | 'id' | 'ids'>) {
  const table = TABLES[item.source];
  const now = Date.now();
  for (const id of item.ids ?? [item.id]) db.update(table).set(softDelete(now)).where(eq(table.id, id)).run();
}

// ---------- Pemantau ----------

/** Sesi aplikasi yang menyentuh satu hari, urut dari terbaru. */
export function useDaySessions(day: string) {
  const [start, end] = dayBounds(day);
  return (
    useLiveQuery(
      db
        .select()
        .from(usageSession)
        .where(and(isNull(usageSession.deletedAt), gte(usageSession.endAt, start), lt(usageSession.startAt, end)))
        .orderBy(desc(usageSession.startAt)),
      [day],
    ).data ?? []
  );
}

export function setSessionIntent(id: string, intent: 'belajar' | 'hiburan' | 'lainnya') {
  db.update(usageSession).set({ intent, updatedAt: Date.now() }).where(eq(usageSession.id, id)).run();
}

export function useAppRules() {
  return useLiveQuery(db.select().from(appRule).where(isNull(appRule.deletedAt)).orderBy(asc(appRule.label))).data ?? [];
}

export function updateAppRule(id: string, patch: Partial<Pick<typeof appRule.$inferSelect, 'mode' | 'sessionLimitSec'>>) {
  db.update(appRule).set({ ...patch, updatedAt: Date.now() }).where(eq(appRule.id, id)).run();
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
