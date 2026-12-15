/**
 * Jadwal shalat dihitung di HP (offline) dengan adhan.
 *
 * Parameter dicocokkan dengan jadwal Kemenag (Bimas Islam): sudut Subuh 20°, Isya 18°
 * (preset Singapore di adhan), mazhab Syafi'i untuk Ashar, dan ihtiyat +2 menit.
 * Selisih dengan jadwal Kemenag Kota Jakarta ≤ 1 menit (lihat prayer.test.ts).
 */
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';

import { addDays, hm as hmOf } from './days';

export const PRAYERS = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'] as const;
export type Prayer = (typeof PRAYERS)[number];

export const PRAYER_LABEL: Record<Prayer, string> = {
  subuh: 'Subuh',
  dzuhur: 'Dzuhur',
  ashar: 'Ashar',
  maghrib: 'Maghrib',
  isya: 'Isya',
};

export type Place = { lat: number; lng: number };
export type DayTimes = Record<Prayer | 'terbit', number>;

/** Waktu shalat satu hari (epoch ms). `correctionMin` = koreksi manual pengguna untuk semua waktu shalat. */
export function prayerTimes(place: Place, day: string, correctionMin = 0): DayTimes {
  const params = CalculationMethod.Singapore();
  params.madhab = Madhab.Shafi;
  // ihtiyat Kemenag +2 menit; terbit -4 agar cocok dengan jadwal terbit Kemenag
  params.adjustments = {
    fajr: 2 + correctionMin,
    sunrise: -4,
    dhuhr: 2 + correctionMin,
    asr: 2 + correctionMin,
    maghrib: 2 + correctionMin,
    isha: 2 + correctionMin,
  };
  const [y, m, d] = day.split('-').map(Number);
  const t = new PrayerTimes(new Coordinates(place.lat, place.lng), new Date(y, m - 1, d), params);
  return {
    subuh: t.fajr.getTime(),
    terbit: t.sunrise.getTime(),
    dzuhur: t.dhuhr.getTime(),
    ashar: t.asr.getTime(),
    maghrib: t.maghrib.getTime(),
    isya: t.isha.getTime(),
  };
}

/** Waktu shalat yang sudah masuk paling akhir, atau null sebelum Subuh. */
export function currentPrayer(times: DayTimes, now: number): Prayer | null {
  let cur: Prayer | null = null;
  for (const p of PRAYERS) if (times[p] <= now) cur = p;
  return cur;
}

export type ScheduleItem = { day: string; prayer: Prayer; label: string; at: number };

/** Jadwal `days` hari mulai `fromDay`, untuk alarm notifikasi di Kotlin. */
export function buildPrayerSchedule(place: Place, fromDay: string, days: number, correctionMin = 0): ScheduleItem[] {
  const out: ScheduleItem[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(fromDay, i);
    const t = prayerTimes(place, day, correctionMin);
    for (const p of PRAYERS) out.push({ day, prayer: p, label: PRAYER_LABEL[p], at: t[p] });
  }
  return out;
}

/** Label tempat dan cara shalat; tempat dan jamaah boleh terisi sebagian. */
/** Tidak ada ba'diyah setelah Subuh dan Ashar (waktu terlarang shalat sunnah setelahnya). */
export function hasBadiyah(prayer: Prayer) {
  return prayer !== 'subuh' && prayer !== 'ashar';
}

export function prayerPlaceLabel(p: { place: 'masjid' | 'lain' | null; congregation: boolean | null }): string {
  const cara = p.congregation === null ? null : p.congregation ? 'jamaah' : 'sendiri';
  if (p.place === 'masjid') return cara ? `Masjid · ${cara}` : 'Masjid';
  if (cara) return cara === 'jamaah' ? 'Jamaah' : 'Sendiri';
  return p.place === 'lain' ? 'Bukan masjid' : 'tempat belum diisi';
}

const DAY_MS = 24 * 60 * 60_000;

/**
 * Jam di isian → waktu shalat. Isya boleh lewat tengah malam: jam pagi (sebelum Dzuhur) dibaca
 * sebagai dini hari esoknya (mis. 00.30). Jam sore sebelum Isya masuk tetap hari itu (jamak taqdim).
 */
export function resolvePrayerAt(prayer: Prayer, clockAt: number, times: DayTimes): number {
  if (prayer === 'isya' && clockAt < times.isya && clockAt < times.dzuhur) return clockAt + DAY_MS;
  return clockAt;
}

/**
 * Cek jam catatan shalat. Sebelum waktunya masuk (mis. jamak taqdim) boleh, asal alasannya
 * ditulis di catatan. Mengembalikan pesan galat, atau null bila boleh disimpan.
 */
export function prayerTimeError(prayer: Prayer, at: number, times: DayTimes, note: string, now: number): string | null {
  if (at > now) return 'Jam itu belum terjadi.';
  if (at < times[prayer] - 60_000 && !note.trim()) {
    return `Jam sebelum waktu ${PRAYER_LABEL[prayer]} masuk (${hmOf(times[prayer])}). Bila dijamak atau ada alasan lain, tulis di catatan.`;
  }
  return null;
}
