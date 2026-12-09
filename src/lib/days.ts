/**
 * Utilitas hari lokal. "Hari" selalu tanggal lokal HP (YYYY-MM-DD), bukan UTC.
 * Jam ditulis gaya Indonesia: "07.05".
 */

const DAYS = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(ms: number = Date.now()): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** [awal, akhir) hari itu dalam epoch ms. */
export function dayBounds(day: string): [number, number] {
  const start = parseDay(day);
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
  return [start.getTime(), end.getTime()];
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day);
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime());
}

export function hm(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getHours())}.${pad(d.getMinutes())}`;
}

export function parseHm(s: string): { h: number; m: number } | null {
  const match = /^(\d{1,2})[.:](\d{1,2})$/.exec(s.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return { h, m };
}

/** Epoch ms untuk jam tertentu di hari tertentu. */
export function atTime(day: string, time: string): number {
  const t = parseHm(time);
  if (!t) throw new Error(`Jam tidak valid: ${time}`);
  const d = parseDay(day);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.m).getTime();
}

/** "Hari ini · Rabu, 9 Desember", "Kemarin · …", atau tanggal lengkap (tahun bila beda). */
export function formatDay(day: string, today: string = dayKey()): string {
  const d = parseDay(day);
  const t = parseDay(today);
  let label = `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  if (d.getFullYear() !== t.getFullYear()) label += ` ${d.getFullYear()}`;
  if (day === today) return `Hari ini · ${label}`;
  if (day === addDays(today, -1)) return `Kemarin · ${label}`;
  return label;
}

/** Label pendek untuk chip: "Hari ini", "Kemarin", atau "Sen 7 Des". */
export function shortDay(day: string, today: string = dayKey()): string {
  if (day === today) return 'Hari ini';
  if (day === addDays(today, -1)) return 'Kemarin';
  const d = parseDay(day);
  return `${DAYS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 60_000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h} j ${m} mnt` : `${m} mnt`;
}
