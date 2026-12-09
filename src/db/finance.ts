/**
 * Sampel notifikasi bank (PRD §5.8): disimpan mentah di HP sebagai bahan parser Fase 2,
 * kedaluwarsa 90 hari, bisa dihapus kapan saja. Tidak pernah dikirim ke mana pun.
 */
import { count, desc, isNull, lt, max } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import type { ParsedNotif } from '@/lib/monitor';

import { db } from './client';
import { newRow } from './rows';
import { notifSample } from './schema';

const KEEP_MS = 90 * 24 * 60 * 60_000;

export function importNotifs(notifs: ParsedNotif[]) {
  for (const n of notifs) {
    db.insert(notifSample)
      .values({ ...newRow(), ...n, expiresAt: n.postedAt + KEEP_MS })
      .run();
  }
}

/** Hapus sampel kedaluwarsa (hapus sungguhan, bukan soft delete: ini data mentah sementara). */
export function pruneExpiredSamples(now = Date.now()) {
  db.delete(notifSample).where(lt(notifSample.expiresAt, now)).run();
}

export function deleteAllSamples() {
  db.delete(notifSample).run();
}

/** Jumlah dan waktu sampel terakhir per aplikasi (tanpa isi). */
export function useSampleStats() {
  return (
    useLiveQuery(
      db
        .select({ packageName: notifSample.packageName, n: count(), last: max(notifSample.postedAt) })
        .from(notifSample)
        .where(isNull(notifSample.deletedAt))
        .groupBy(notifSample.packageName)
        .orderBy(desc(count())),
    ).data ?? []
  );
}
