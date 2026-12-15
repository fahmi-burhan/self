/**
 * Penjadwal di dalam proses server: setiap 10 menit, bila sudah lewat 06.00 WIB dan rekap hari ini belum ada,
 * buat rekap. Dengan cara ini server yang sempat mati tetap mengejar rekap begitu hidup lagi, tanpa cron.
 * Notifikasi di HP dijadwalkan 06.30, jadi rekap siap sebelum itu.
 */
import type { Config } from './config.js';
import type { DB } from './db.js';
import { buildDigest, readDigest, type Log } from './digest.js';
import { wibDay } from './time.js';

export const BUILD_AFTER_MINUTES = 6 * 60; // 06.00 WIB

export function wibMinutes(ms = Date.now()): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get('hour') * 60 + get('minute');
}

export function startScheduler(db: DB, config: Config, log: Log, everyMs = 10 * 60_000) {
  let running = false;
  let lastFailure = 0;
  const tick = async () => {
    if (running) return;
    const now = Date.now();
    const day = wibDay(now);
    if (wibMinutes(now) < BUILD_AFTER_MINUTES || readDigest(db, day)) return;
    if (now - lastFailure < 30 * 60_000) return; // jeda 30 menit setelah gagal
    running = true;
    try {
      await buildDigest(db, config, day, log);
    } catch (e) {
      lastFailure = Date.now();
      log(`rekap ${day} gagal: ${(e as Error).message}`);
    } finally {
      running = false;
    }
  };
  void tick();
  return setInterval(tick, everyMs);
}
