/**
 * Yang sudah tercatat (shalat, tidur malam) untuk 3 hari terakhir, dikirim ke Kotlin supaya
 * notifikasi pagi "Kemarin belum tercatat" dan notifikasi waktu shalat tahu keadaan terbaru
 * walau aplikasi tertutup. Kotlin menambah sendiri catatan dari tombol notifikasi.
 */
import { and, desc, eq, gte, inArray, isNull, lt } from 'drizzle-orm';

import { addDays, atTime, dayBounds, dayKey } from '@/lib/days';

import UsageMonitor from '../../modules/usage-monitor';
import { db } from './client';
import { prayerLog, sleepLog } from './schema';

/** Tidur malam yang berakhir di hari itu (sama dengan useLastNight). */
export function nightEndingOn(day: string) {
  const [, end] = dayBounds(day);
  return (
    db
      .select()
      .from(sleepLog)
      .where(and(isNull(sleepLog.deletedAt), eq(sleepLog.kind, 'malam'), gte(sleepLog.endAt, atTime(addDays(day, -1), '12.00')), lt(sleepLog.endAt, end)))
      .orderBy(desc(sleepLog.endAt))
      .get() ?? null
  );
}

export function pushLoggedState(today = dayKey()) {
  const days = [addDays(today, -2), addDays(today, -1), today];
  const prayers = db
    .select({ day: prayerLog.day, prayer: prayerLog.prayer })
    .from(prayerLog)
    .where(and(isNull(prayerLog.deletedAt), inArray(prayerLog.day, days)))
    .all();
  const state = Object.fromEntries(
    days.map((d) => {
      const night = nightEndingOn(d);
      return [d, { prayers: prayers.filter((p) => p.day === d).map((p) => p.prayer), sleep: night !== null && night.source !== 'estimasi' }];
    }),
  );
  UsageMonitor.setLoggedState(JSON.stringify(state));
}
