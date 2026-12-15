/**
 * Jurnal harian, refleksi pekanan, ringkasan muhasabah, dan pengingatnya (PRD §5.6–5.7).
 * Isi jurnal hanya disimpan di HP dan tidak pernah dikirim ke notifikasi atau log.
 */
import { and, asc, desc, eq, gte, isNull, lt } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { addDays, atTime, dayBounds, dayKey } from '@/lib/days';
import { prayerTimes } from '@/lib/prayer';
import { weekStart } from '@/lib/week';

import UsageMonitor from '../../modules/usage-monitor';
import { db } from './client';
import { getSetting } from './data';
import type { SavedPlace } from './prayer';
import { newRow } from './rows';
import { baseline, journal, prayerLog, reflection, sleepLog, usageSession } from './schema';

// ---------- Jurnal ----------

export function useJournal(day: string) {
  return useLiveQuery(db.select().from(journal).where(and(isNull(journal.deletedAt), eq(journal.day, day))), [day]).data?.[0] ?? null;
}

export function saveJournal(day: string, body: string, prompt?: string | null) {
  const now = Date.now();
  const existing = db.select().from(journal).where(eq(journal.day, day)).get();
  if (existing) {
    db.update(journal).set({ body, prompt: prompt ?? existing.prompt, deletedAt: null, updatedAt: now }).where(eq(journal.id, existing.id)).run();
  } else {
    db.insert(journal).values({ ...newRow(now), day, body, prompt: prompt ?? null }).run();
  }
}

/** Jurnal dalam rentang hari (untuk cuplikan muhasabah). */
export function useJournalsBetween(fromDay: string, toDay: string) {
  return (
    useLiveQuery(
      db
        .select()
        .from(journal)
        .where(and(isNull(journal.deletedAt), gte(journal.day, fromDay), lt(journal.day, addDays(toDay, 1))))
        .orderBy(asc(journal.day)),
      [fromDay, toDay],
    ).data ?? []
  );
}

// ---------- Refleksi ----------

export function useReflection(start: string) {
  return useLiveQuery(db.select().from(reflection).where(and(isNull(reflection.deletedAt), eq(reflection.weekStart, start))), [start]).data?.[0] ?? null;
}

export function saveReflection(start: string, r: { gratitude: string; improve: string; intention: string }) {
  const now = Date.now();
  const existing = db.select().from(reflection).where(eq(reflection.weekStart, start)).get();
  if (existing) db.update(reflection).set({ ...r, deletedAt: null, updatedAt: now }).where(eq(reflection.id, existing.id)).run();
  else db.insert(reflection).values({ ...newRow(now), weekStart: start, ...r }).run();
}

/** Niat pekan ini = niat yang ditulis di muhasabah pekan lalu. */
export function useCurrentIntention(today = dayKey()) {
  const prev = addDays(weekStart(today), -7);
  return useReflection(prev)?.intention?.trim() || null;
}

// ---------- Ringkasan pekan ----------

/** Data mentah untuk layar muhasabah: pekan `start` (Senin–Ahad), pekan sebelumnya, dan 12 pekan Subuh. */
export function useWeekData(start: string) {
  const [from] = dayBounds(start);
  const [, to] = dayBounds(addDays(start, 6));
  const [prevFrom] = dayBounds(addDays(start, -7));
  const heatFrom = addDays(start, -77);

  const prayers = useLiveQuery(
    db.select().from(prayerLog).where(and(isNull(prayerLog.deletedAt), gte(prayerLog.day, heatFrom), lt(prayerLog.day, addDays(start, 7)))),
    [start],
  ).data ?? [];
  const sessions = useLiveQuery(
    db.select().from(usageSession).where(and(isNull(usageSession.deletedAt), gte(usageSession.endAt, prevFrom), lt(usageSession.startAt, to))),
    [start],
  ).data ?? [];
  const sleeps = useLiveQuery(
    db.select().from(sleepLog).where(and(isNull(sleepLog.deletedAt), gte(sleepLog.endAt, from), lt(sleepLog.endAt, to))),
    [start],
  ).data ?? [];
  const base = useLiveQuery(db.select().from(baseline).where(isNull(baseline.deletedAt)).orderBy(desc(baseline.createdAt))).data?.[0] ?? null;

  return { prayers, sessions, sleeps, baseline: base, range: { from, to, prevFrom } };
}

// ---------- Pengingat ----------

function isyaAt(day: string) {
  const place = getSetting<SavedPlace | null>('prayerPlace', null);
  return place ? prayerTimes(place, day, getSetting('prayerCorrection', 0)).isya : atTime(day, '19.15');
}

/** Pengingat jurnal (Isya + 60 menit, tiap hari) dan muhasabah (Ahad, Isya + 30 menit), 14 hari ke depan. */
/** Jam pengingat "Kemarin belum tercatat". */
export const GAP_REMINDER_AT = '07.00';

export function pushDailyReminders() {
  const journalOn = getSetting('journalReminder', true);
  const muhasabahOn = getSetting('muhasabahReminder', true);
  const backupOn = getSetting('backupReminder', true);
  const gapOn = getSetting('gapReminder', true);
  const today = dayKey();
  const list: { at: number; kind: string; title: string; text: string; route: string; day?: string }[] = [];
  for (let i = 0; i < 14; i++) {
    const day = addDays(today, i);
    const isya = isyaAt(day);
    const [y, m, d] = day.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    const sunday = weekday === 0;
    // Pagi: shalat/tidur kemarin yang belum tercatat. Isinya dihitung Kotlin saat berbunyi.
    if (gapOn) {
      const prev = addDays(day, -1);
      list.push({ at: atTime(day, GAP_REMINDER_AT), kind: 'gap', title: 'Kemarin belum tercatat', text: '', route: `catatan?day=${prev}`, day: prev });
    }
    if (backupOn && weekday === 5) {
      list.push({ at: atTime(day, '20.00'), kind: 'backup', title: 'Backup pekanan', text: 'Data self hanya ada di HP ini. Simpan salinannya.', route: 'aturan' });
    }
    if (muhasabahOn && sunday) {
      list.push({ at: isya + 30 * 60_000, kind: 'muhasabah', title: 'Waktunya muhasabah pekanan', text: 'Ringkasan pekan ini sudah siap. Sekitar 10 menit.', route: 'muhasabah' });
    }
    if (journalOn) list.push({ at: isya + 60 * 60_000, kind: 'jurnal', title: 'Jurnal hari ini', text: 'Ada yang ingin ditulis?', route: 'catatan' });
  }
  list.sort((a, b) => a.at - b.at);
  UsageMonitor.setDailyReminders(JSON.stringify(list));
}
