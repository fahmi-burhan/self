/**
 * Lokasi & tempat (M5a, PRD §5.12): tempat yang ditandai, titik lokasi dari pemantau, dan persinggahan.
 * Koordinat hanya disimpan di HP, tidak pernah di-log, tidak dikirim ke mana pun.
 *
 * - Titik mentah (`location_point`) disimpan 14 hari.
 * - Sebelum dihapus, persinggahan hari itu diringkas ke `place_visit` (permanen).
 */
import { and, asc, eq, gte, isNull, lt } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';

import { addDays, dayBounds, dayKey } from '@/lib/days';
import type { ParsedLoc } from '@/lib/monitor';
import {
  daySegments,
  detectStays,
  matchPlace,
  matchStays,
  mosqueWindows,
  placeTotals,
  type LocPoint,
  type MatchedStay,
  type PlaceKind,
  type PlaceRef,
  type Span,
} from '@/lib/places';

import UsageMonitor from '../../modules/usage-monitor';
import { db } from './client';
import { newRow } from './rows';
import { locationPoint, monitorGap, place, placeVisit } from './schema';

export const KEEP_POINTS_DAYS = 14;
const DAY_MS = 24 * 3600_000;

// ---------- tempat ----------

export function usePlaces(): PlaceRef[] {
  const rows = useLiveQuery(db.select().from(place).where(isNull(place.deletedAt)).orderBy(asc(place.name))).data;
  return useMemo(() => (rows ?? []).map(toRef), [rows]);
}

const toRef = (r: typeof place.$inferSelect): PlaceRef => ({ id: r.id, name: r.name, kind: r.kind, lat: r.lat, lng: r.lng, radius: r.radius });

export function getPlaces(): PlaceRef[] {
  return db.select().from(place).where(isNull(place.deletedAt)).all().map(toRef);
}

/** Kirim koordinat masjid ke Kotlin untuk saran di notifikasi shalat (tanpa nama tempat). */
export function pushPlaces() {
  const mosques = getPlaces()
    .filter((p) => p.kind === 'masjid')
    .map((p) => ({ kind: p.kind, lat: p.lat, lng: p.lng, radius: p.radius }));
  UsageMonitor.setPlaces(JSON.stringify(mosques));
}

export function addPlace(input: { name: string; kind: PlaceKind; lat: number; lng: number; radius: number }) {
  const row = newRow();
  db.insert(place).values({ ...row, ...input }).run();
  pushPlaces();
  return row.id;
}

export function updatePlace(id: string, patch: Partial<{ name: string; kind: PlaceKind; radius: number }>) {
  db.update(place).set({ ...patch, updatedAt: Date.now() }).where(eq(place.id, id)).run();
  pushPlaces();
}

export function deletePlace(id: string) {
  const now = Date.now();
  db.update(place).set({ deletedAt: now, updatedAt: now }).where(eq(place.id, id)).run();
  db.update(placeVisit).set({ placeId: null, updatedAt: now }).where(eq(placeVisit.placeId, id)).run();
  pushPlaces();
}

/** Gabungkan tempat `fromId` ke `intoId`: persinggahan lama ikut pindah, lalu `fromId` dihapus. */
export function mergePlace(fromId: string, intoId: string) {
  const now = Date.now();
  db.transaction((tx) => {
    tx.update(placeVisit).set({ placeId: intoId, updatedAt: now }).where(eq(placeVisit.placeId, fromId)).run();
    tx.update(place).set({ deletedAt: now, updatedAt: now }).where(eq(place.id, fromId)).run();
  });
  pushPlaces();
}

// ---------- izin & status ----------

export type LocationSetup = { enabled: boolean; fine: boolean; background: boolean; tracking: boolean };

export function readLocationSetup(): LocationSetup {
  return UsageMonitor.getLocationStatus();
}

/**
 * Nyalakan fitur: minta izin lokasi akurat lalu "Izinkan sepanjang waktu".
 * Di Android 11+ izin latar belakang tidak bisa diberikan dari dialog; Android membuka halaman pengaturan izin.
 */
export async function enableLocation(): Promise<'nyala' | 'tanpa-akurat' | 'tanpa-latar'> {
  if (Platform.OS !== 'android') return 'tanpa-akurat';
  const fine = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, {
    title: 'Lokasi akurat untuk Lokasi & tempat',
    message: 'self mencatat tempat yang kamu singgahi (rumah, masjid, kerja) dan lamanya. Datanya hanya disimpan di HP dan tidak dikirim ke mana pun.',
    buttonPositive: 'Lanjut',
    buttonNegative: 'Nanti',
  });
  if (fine !== PermissionsAndroid.RESULTS.GRANTED) return 'tanpa-akurat';
  if (Platform.Version >= 29) {
    const bg = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_BACKGROUND_LOCATION, {
      title: 'Izinkan sepanjang waktu',
      message: 'Agar persinggahan tetap tercatat saat aplikasi tertutup, pilih "Izinkan sepanjang waktu" di halaman berikutnya.',
      buttonPositive: 'Buka',
      buttonNegative: 'Nanti',
    });
    if (bg !== PermissionsAndroid.RESULTS.GRANTED) return 'tanpa-latar';
  }
  UsageMonitor.setLocationEnabled(true);
  pushPlaces();
  return 'nyala';
}

export function disableLocation() {
  UsageMonitor.setLocationEnabled(false);
}

/** Lokasi akurat sekarang untuk "Tandai tempat ini". */
export async function currentPosition() {
  return Promise.race([UsageMonitor.getPreciseLocation(), new Promise<null>((r) => setTimeout(() => r(null), 25_000))]);
}

// ---------- titik & persinggahan ----------

export function importLocations(locs: ParsedLoc[]) {
  if (locs.length === 0) return;
  db.transaction((tx) => {
    for (const l of locs) tx.insert(locationPoint).values({ ...newRow(), ...l }).onConflictDoNothing().run();
  });
}

function pointsBetween(from: number, to: number): LocPoint[] {
  return db
    .select({ at: locationPoint.at, lat: locationPoint.lat, lng: locationPoint.lng, acc: locationPoint.acc })
    .from(locationPoint)
    .where(and(isNull(locationPoint.deletedAt), gte(locationPoint.at, from), lt(locationPoint.at, to)))
    .orderBy(asc(locationPoint.at))
    .all();
}

function gapsBetween(from: number, to: number): Span[] {
  return db
    .select({ startAt: monitorGap.startAt, endAt: monitorGap.endAt })
    .from(monitorGap)
    .where(and(isNull(monitorGap.deletedAt), lt(monitorGap.startAt, to), gte(monitorGap.endAt, from)))
    .all();
}

/**
 * Persinggahan yang menyentuh [from, to). Titik dari sehari sebelumnya ikut dibaca agar tempat
 * saat tengah malam diketahui. `until` = sampai kapan persinggahan terakhir boleh diperpanjang.
 */
export function staysBetween(from: number, to: number, places: PlaceRef[], until: number): MatchedStay[] {
  const points = pointsBetween(from - DAY_MS, to);
  const gaps = gapsBetween(from - DAY_MS, to);
  const computed = matchStays(detectStays(points, gaps, until), places);
  // Hari yang titik mentahnya sudah diringkas: ambil dari place_visit.
  const visits = db
    .select()
    .from(placeVisit)
    .where(and(isNull(placeVisit.deletedAt), lt(placeVisit.startAt, to), gte(placeVisit.endAt, from)))
    .all()
    .map((v) => ({
      startAt: v.startAt,
      endAt: v.endAt,
      lat: v.lat,
      lng: v.lng,
      n: 1,
      place: places.find((p) => p.id === v.placeId) ?? null,
    }));
  const firstPoint = points[0]?.at ?? Infinity;
  const older = visits.filter((v) => v.startAt < firstPoint);
  // Persinggahan lama tanpa nama dicocokkan ulang (mungkin tempatnya baru ditandai).
  return [...older.map((v) => (v.place ? v : { ...v, place: matchPlace(v, places) })), ...computed]
    .filter((s) => s.startAt < to && s.endAt > from)
    .sort((a, b) => a.startAt - b.startAt);
}

/** Data untuk kartu Tempat di Catatan. */
export function useDayPlaces(day: string, places: PlaceRef[], tracking: boolean) {
  const [from, to] = dayBounds(day);
  // Bergantung pada jumlah titik hari itu supaya kartu diperbarui saat titik baru masuk.
  const live = useLiveQuery(
    db.select({ at: locationPoint.at }).from(locationPoint).where(and(gte(locationPoint.at, from - DAY_MS), lt(locationPoint.at, to))),
    [day],
  ).data;
  const count = live?.length ?? 0;
  return useMemo(() => {
    const now = Date.now();
    const until = tracking ? Math.min(now, to) : undefined;
    const stays = staysBetween(from, to, places, until ?? 0);
    return { stays, segments: daySegments(from, Math.min(to, now), stays, gapsBetween(from, to)) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day, places, tracking, count]);
}

/**
 * Ringkas hari-hari yang titiknya akan dihapus ke place_visit, lalu hapus titik > 14 hari.
 * Dipanggil saat aplikasi dibuka (bersama sinkron pemantau).
 */
export function compactOldPoints(today = dayKey()) {
  const cutoffDay = addDays(today, -KEEP_POINTS_DAYS);
  const [cutoff] = dayBounds(cutoffDay);
  const oldest = db
    .select({ at: locationPoint.at })
    .from(locationPoint)
    .where(lt(locationPoint.at, cutoff))
    .orderBy(asc(locationPoint.at))
    .limit(1)
    .get();
  if (!oldest) return;
  const places = getPlaces();
  const stays = matchStays(detectStays(pointsBetween(oldest.at, cutoff), gapsBetween(oldest.at, cutoff), cutoff), places);
  db.transaction((tx) => {
    for (const s of stays) {
      tx.insert(placeVisit)
        .values({ ...newRow(), placeId: s.place?.id ?? null, startAt: s.startAt, endAt: Math.min(s.endAt, cutoff), lat: s.lat, lng: s.lng })
        .onConflictDoNothing()
        .run();
    }
    tx.delete(locationPoint).where(lt(locationPoint.at, cutoff)).run();
  });
}

/**
 * Ringkasan pekan untuk Muhasabah: lama per jenis tempat, perjalanan, dan berapa waktu shalat
 * yang jendelanya (waktu masuk + 60 menit) bertepatan dengan persinggahan di masjid.
 */
export function weekPlaceSummary(startDay: string, endDay: string, places: PlaceRef[], prayerWindows: Span[], now = Date.now()) {
  const [from] = dayBounds(startDay);
  const [, to] = dayBounds(endDay);
  const upto = Math.min(to, now);
  const stays = staysBetween(from, upto, places, readLocationSetup().tracking ? upto : 0);
  const segments = daySegments(from, upto, stays, gapsBetween(from, upto));
  return { totals: placeTotals(segments), mosque: mosqueWindows(prayerWindows.filter((w) => w.startAt < upto), stays), hasData: segments.length > 0 };
}
