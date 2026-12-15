/**
 * Jembatan antara pemantau Kotlin (modules/usage-monitor) dan database.
 * - importMonitorEvents: sedot antrean → usage_session, niat susulan, monitor_gap
 * - pushMonitorConfig: kirim aturan app_rule + status observasi ke Kotlin
 * - finishObservationIfDue: simpan baseline saat 14 hari observasi selesai
 */
import { and, asc, count, eq, gte, isNull, lt } from 'drizzle-orm';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { dayBounds, dayKey } from '@/lib/days';
import { computeBaseline, observationState, parseMonitorEvents } from '@/lib/monitor';

import UsageMonitor, { type MonitorRule } from '../../modules/usage-monitor';
import { db } from './client';
import { getSetting, setSetting } from './data';
import { importPrayerEvents, pushPrayerSchedule, refreshPlace } from './prayer';
import { importNotifs, pruneExpiredSamples } from './finance';
import { pushLoggedState } from './gaps';
import { flushFeedback, importNews, pruneNews } from './news';
import { compactOldPoints, importLocations, pushPlaces } from './places';
import { pushDailyReminders } from './journal';
import { newRow } from './rows';
import { ensureNightEstimates, importFasts, importScreens, importSleeps, pushReminders } from './sleep';
import { appRule, baseline, monitorGap, usageSession } from './schema';

const SYNC_EVERY_MS = 30_000;

export function importMonitorEvents() {
  const lines = UsageMonitor.drainEvents();
  if (lines.length === 0) return { sessions: 0, intents: 0, gaps: 0, prayers: 0, invalid: 0 };
  const parsed = parseMonitorEvents(lines);

  db.transaction((tx) => {
    for (const s of parsed.sessions) {
      tx.insert(usageSession).values({ ...newRow(), ...s }).onConflictDoNothing().run();
    }
    for (const i of parsed.intents) {
      tx.update(usageSession)
        .set({ intent: i.intent, updatedAt: Date.now() })
        .where(and(eq(usageSession.packageName, i.packageName), eq(usageSession.startAt, i.startAt)))
        .run();
    }
    for (const g of parsed.gaps) {
      tx.insert(monitorGap).values({ ...newRow(), ...g }).onConflictDoNothing().run();
    }
  });
  importPrayerEvents(parsed.prayers);
  importScreens(parsed.screens);
  importSleeps(parsed.sleeps);
  importFasts(parsed.fasts);
  importNotifs(parsed.notifs);
  importLocations(parsed.locs);
  importNews(parsed.digests, parsed.ratings);
  return { sessions: parsed.sessions.length, intents: parsed.intents.length, gaps: parsed.gaps.length, prayers: parsed.prayers.length, invalid: parsed.invalid };
}

/** Observasi berjalan sampai baseline tersimpan. */
export function isObserving(today = dayKey()) {
  const state = observationState(getSetting<string | null>('observationStart', null), today);
  return state.status !== 'selesai';
}

export function pushMonitorConfig() {
  const rules: MonitorRule[] = db
    .select()
    .from(appRule)
    .where(isNull(appRule.deletedAt))
    .orderBy(asc(appRule.label))
    .all()
    .map((r) => ({ package: r.packageName, label: r.label, mode: r.mode, limitSec: r.sessionLimitSec }));
  UsageMonitor.setConfig(JSON.stringify(rules), isObserving());
}

/** Simpan baseline sekali, di hari pertama setelah 14 hari observasi. */
export function finishObservationIfDue(today = dayKey()) {
  const start = getSetting<string | null>('observationStart', null);
  const state = observationState(start, today);
  if (!start || state.status !== 'selesai') return;
  const [{ n }] = db.select({ n: count() }).from(baseline).where(isNull(baseline.deletedAt)).all();
  if (n > 0) return;
  const [from] = dayBounds(start);
  const [, to] = dayBounds(state.endDay);
  const sessions = db
    .select()
    .from(usageSession)
    .where(and(isNull(usageSession.deletedAt), gte(usageSession.endAt, from), lt(usageSession.startAt, to)))
    .all();
  const b = computeBaseline(start, sessions);
  db.insert(baseline).values({ ...newRow(), startDay: b.startDay, endDay: b.endDay, data: JSON.stringify(b) }).run();
  pushMonitorConfig(); // teguran mulai aktif
}

/** Nyalakan pemantau; hari pertama menyala = awal mode observasi. */
export function startMonitor() {
  if (!getSetting<string | null>('observationStart', null)) setSetting('observationStart', dayKey());
  setSetting('monitorEnabled', true);
  pushMonitorConfig();
  UsageMonitor.start();
}

export function stopMonitor() {
  setSetting('monitorEnabled', false);
  UsageMonitor.stop();
}

/** Sinkronkan saat aplikasi dibuka, kembali ke depan, dan tiap 30 detik selama terbuka. */
export function useMonitorSync() {
  useEffect(() => {
    const sync = () => {
      try {
        importMonitorEvents();
        finishObservationIfDue();
        ensureNightEstimates();
        pruneExpiredSamples();
        pushLoggedState();
      } catch (e) {
        if (__DEV__) console.warn('[monitor] sinkronisasi gagal', e);
      }
    };
    try {
      pushMonitorConfig();
      pushPrayerSchedule();
      pushReminders();
      pushDailyReminders();
      pushPlaces();
      compactOldPoints();
      pruneNews();
      void flushFeedback();
    } catch (e) {
      if (__DEV__) console.warn('[monitor] kirim aturan/jadwal gagal', e);
    }
    // Lokasi diperbarui diam-diam bila izin sudah ada (tanpa memunculkan dialog).
    refreshPlace(false).catch(() => {});
    sync();
    const id = setInterval(sync, SYNC_EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && sync());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
}
