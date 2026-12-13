/**
 * Shalat: lokasi kasar, jadwal ke Kotlin (alarm notifikasi), dan catatan shalat.
 * Koordinat hanya disimpan di HP (dibulatkan ±1 km) dan tidak dikirim ke layanan mana pun.
 */
import { and, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { PermissionsAndroid } from 'react-native';

import { dayKey } from '@/lib/days';
import type { ParsedPrayer } from '@/lib/monitor';
import { buildPrayerSchedule, prayerTimes, type Place, type Prayer } from '@/lib/prayer';

import UsageMonitor from '../../modules/usage-monitor';
import { db } from './client';
import { getSetting, setSetting, useSetting } from './data';
import { newRow } from './rows';
import { prayerLog } from './schema';

/** Jadwal yang dikirim ke alarm Kotlin: 14 hari ke depan (diperbarui setiap aplikasi dibuka). */
const SCHEDULE_DAYS = 14;
/** Pindah lebih dari ini = perbarui lokasi (safar). */
const MOVE_KM = 20;

export type SavedPlace = Place & { updatedAt: number };

const round = (n: number) => Math.round(n * 100) / 100;

function distanceKm(a: Place, b: Place) {
  const r = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

/**
 * Ambil lokasi kasar dan simpan bila belum ada atau sudah pindah > 20 km.
 * `ask` = boleh memunculkan dialog izin (hanya dari tombol di Aturan, bukan otomatis).
 */
export async function refreshPlace(ask = false): Promise<'tersimpan' | 'sama' | 'tanpa-izin' | 'gagal'> {
  // Hanya izin lokasi kasar; izin presisi tidak pernah diminta.
  const granted = ask
    ? (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION, {
        title: 'Lokasi untuk jadwal shalat',
        message: 'self memakai lokasi kasar (sekitar 1 km) untuk menghitung jadwal shalat. Lokasi hanya disimpan di HP.',
        buttonPositive: 'Izinkan',
        buttonNegative: 'Nanti',
      })) === PermissionsAndroid.RESULTS.GRANTED
    : await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION);
  if (!granted) return 'tanpa-izin';
  try {
    // Layanan lokasi bisa lama tanpa sinyal; jangan biarkan tombol menunggu tanpa batas.
    const pos = await Promise.race([UsageMonitor.getCoarseLocation(), new Promise<null>((r) => setTimeout(() => r(null), 20_000))]);
    if (!pos) return 'gagal';
    const next: Place = { lat: round(pos.lat), lng: round(pos.lng) };
    const saved = getSetting<SavedPlace | null>('prayerPlace', null);
    if (saved && distanceKm(saved, next) < MOVE_KM) return 'sama';
    setSetting('prayerPlace', { ...next, updatedAt: Date.now() });
    pushPrayerSchedule();
    return 'tersimpan';
  } catch {
    return 'gagal';
  }
}

/** Kirim jadwal 14 hari ke Kotlin; alarm dijadwalkan dari sana. */
export function pushPrayerSchedule() {
  const place = getSetting<SavedPlace | null>('prayerPlace', null);
  const enabled = getSetting('prayerNotif', true);
  const correction = getSetting('prayerCorrection', 0);
  if (!place) return;
  const schedule = buildPrayerSchedule(place, dayKey(), SCHEDULE_DAYS, correction).map((s) => ({
    day: s.day,
    prayer: s.prayer,
    label: s.label,
    at: s.at,
  }));
  UsageMonitor.setPrayerSchedule(JSON.stringify(schedule), enabled);
}

/** Jadwal hari ini, atau null bila lokasi belum ada. */
export function useTodayPrayerTimes(day = dayKey()) {
  const place = useSetting<SavedPlace | null>('prayerPlace', null);
  const correction = useSetting('prayerCorrection', 0);
  return place ? prayerTimes(place, day, correction) : null;
}

export function usePrayerLogs(day: string) {
  return useLiveQuery(db.select().from(prayerLog).where(and(isNull(prayerLog.deletedAt), eq(prayerLog.day, day))), [day]).data ?? [];
}

type PrayerInput = {
  day: string;
  prayer: Prayer;
  at: number;
  place?: 'masjid' | 'lain' | null;
  congregation?: boolean | null;
  qabliyah?: boolean;
  badiyah?: boolean;
  note?: string | null;
};

/**
 * Satu catatan per shalat per hari: perbarui bila sudah ada, buat bila belum.
 * Nilai undefined tidak mengubah kolomnya (langkah "sudah" lalu langkah "tempat").
 */
export function upsertPrayer(input: PrayerInput) {
  const now = Date.now();
  const existing = db
    .select()
    .from(prayerLog)
    .where(and(isNull(prayerLog.deletedAt), eq(prayerLog.day, input.day), eq(prayerLog.prayer, input.prayer)))
    .get();
  const patch = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Partial<PrayerInput>;
  if (existing) {
    db.update(prayerLog).set({ ...patch, updatedAt: now }).where(eq(prayerLog.id, existing.id)).run();
  } else {
    db.insert(prayerLog)
      .values({ ...newRow(now), day: input.day, prayer: input.prayer, at: input.at, place: input.place ?? null, congregation: input.congregation ?? null, qabliyah: input.qabliyah ?? false, badiyah: input.badiyah ?? false, note: input.note ?? null })
      .run();
  }
}

/** Kejadian shalat dari notifikasi: langkah "sudah" tidak menimpa tempat yang sudah diisi. */
export function importPrayerEvents(prayers: ParsedPrayer[]) {
  for (const p of prayers) {
    upsertPrayer({
      day: p.day,
      prayer: p.prayer,
      at: p.at,
      place: p.place === null ? undefined : p.place,
      congregation: p.congregation === null ? undefined : p.congregation,
    });
  }
}

export function deletePrayer(id: string) {
  const now = Date.now();
  db.update(prayerLog).set({ deletedAt: now, updatedAt: now }).where(eq(prayerLog.id, id)).run();
}
