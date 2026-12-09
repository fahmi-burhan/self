/**
 * Logika muhasabah pekanan (PRD §5.7): pekan Senin–Ahad, grid shalat, heatmap Subuh, rata-rata jam tidur.
 * Angka netral, tanpa skor.
 */
import { addDays } from './days';
import { PRAYERS, type Prayer } from './prayer';

/** Senin dari pekan yang memuat `day`. */
export function weekStart(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay(); // 0 = Ahad
  return addDays(day, -((weekday + 6) % 7));
}

export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));

/** mj = masjid·jamaah, j = jamaah, s = sendiri, ? = tempat belum diisi, x = tidak tercatat, nanti = belum tiba */
export type PrayerStatus = 'mj' | 'j' | 's' | '?' | 'x' | 'nanti';
type PrayerRow = { day: string; prayer: string; place: 'masjid' | 'lain' | null; congregation: boolean | null };

function statusOf(log: PrayerRow | undefined, day: string, today: string): PrayerStatus {
  if (day > today) return 'nanti';
  if (!log) return 'x';
  if (log.place === null || log.congregation === null) return '?';
  if (log.place === 'masjid') return 'mj';
  return log.congregation ? 'j' : 's';
}

export function prayerGrid(start: string, today: string, logs: PrayerRow[]) {
  const days = weekDays(start);
  const byKey = new Map(logs.map((l) => [`${l.day}|${l.prayer}`, l]));
  const counts: Record<Exclude<PrayerStatus, 'nanti'>, number> = { mj: 0, j: 0, s: 0, '?': 0, x: 0 };
  const grid = {} as Record<Prayer, PrayerStatus[]>;
  for (const p of PRAYERS) {
    grid[p] = days.map((d) => {
      const st = statusOf(byKey.get(`${d}|${p}`), d, today);
      if (st !== 'nanti') counts[st]++;
      return st;
    });
  }
  return { ...grid, counts };
}

/** Heatmap Subuh 12 pekan (84 hari, per kolom Senin–Ahad), berakhir di pekan berjalan. */
export function subuhHeatmap(today: string, logs: PrayerRow[]) {
  const start = addDays(weekStart(today), -77);
  const byDay = new Map(logs.filter((l) => l.prayer === 'subuh').map((l) => [l.day, l]));
  return Array.from({ length: 84 }, (_, i) => {
    const day = addDays(start, i);
    return { day, status: statusOf(byDay.get(day), day, today) };
  });
}

/**
 * Rata-rata jam (HH.mm) dari sekumpulan waktu, aman melewati tengah malam:
 * jam sebelum 12.00 dianggap +24 jam, jadi 23.30 dan 00.30 rata-ratanya 00.00.
 */
export function averageClock(times: number[]): string | null {
  if (times.length === 0) return null;
  const mins = times.map((t) => {
    const d = new Date(t);
    const m = d.getHours() * 60 + d.getMinutes();
    return m < 12 * 60 ? m + 24 * 60 : m;
  });
  const avg = Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) % (24 * 60);
  return `${String(Math.floor(avg / 60)).padStart(2, '0')}.${String(avg % 60).padStart(2, '0')}`;
}
