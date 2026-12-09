/**
 * Kalender Hijriah tabular (aritmetika, siklus 30 tahun), tanpa library.
 * Hasilnya bisa selisih ±1 hari dari Umm al-Qura maupun ketetapan Kemenag (sidang isbat);
 * pengguna menyesuaikan lewat koreksi hari (setting `hijriCorrection`).
 */
import { addDays } from './days';

export type Hijri = { year: number; month: number; day: number };

export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabiul Awal',
  'Rabiul Akhir',
  'Jumadil Awal',
  'Jumadil Akhir',
  'Rajab',
  "Sya'ban",
  'Ramadhan',
  'Syawal',
  "Dzulqa'dah",
  'Dzulhijjah',
];

/** Julian Day Number untuk tanggal Gregorian. */
function julianDay(y: number, m: number, d: number) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

/** Tanggal Hijriah untuk hari lokal "YYYY-MM-DD". `correction` = geser ±hari. */
export function toHijri(day: string, correction = 0): Hijri {
  const [y, m, d] = day.split('-').map(Number);
  const jd = julianDay(y, m, d) + correction;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j = Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) + Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  return { year: 30 * n + j - 30, month, day: l - Math.floor((709 * month) / 24) };
}

export function formatHijri(h: Hijri) {
  return `${h.day} ${HIJRI_MONTHS[h.month - 1]} ${h.year} H`;
}

export const isAyyamulBidh = (h: Hijri) => h.day >= 13 && h.day <= 15;

/** Hari yang tidak boleh puasa sunnah: Ramadhan (wajib), Idul Fitri, Idul Adha, hari tasyriq. */
const isExcluded = (h: Hijri) => h.month === 9 || (h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13);

export type FastingDay = { day: string; reason: string; hijri: Hijri };

/** Hari puasa sunnah (Senin, Kamis, Ayyamul Bidh) dalam `days` hari mulai `fromDay`. */
export function upcomingFastingDays(fromDay: string, days: number, correction = 0): FastingDay[] {
  const out: FastingDay[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(fromDay, i);
    const h = toHijri(day, correction);
    if (isExcluded(h)) continue;
    const [y, m, d] = day.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    const reasons = [weekday === 1 ? 'Senin' : null, weekday === 4 ? 'Kamis' : null, isAyyamulBidh(h) ? 'Ayyamul Bidh' : null].filter(Boolean);
    if (reasons.length) out.push({ day, reason: reasons.join(' · '), hijri: h });
  }
  return out;
}
