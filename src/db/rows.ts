import { randomUUID } from 'expo-crypto';

/** Kolom wajib untuk baris baru (id UUID + cap waktu). */
export function newRow(now = Date.now()) {
  return { id: randomUUID(), createdAt: now, updatedAt: now, deletedAt: null };
}

/** Kolom untuk menandai baris terhapus (soft delete). */
export function softDelete(now = Date.now()) {
  return { deletedAt: now, updatedAt: now };
}
