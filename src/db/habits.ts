/**
 * Kelola kebiasaan: tambah, ubah, urutkan, hapus (soft delete; catatan lama tetap tersimpan).
 */
import { and, count, eq, isNull, max } from 'drizzle-orm';

import { cleanHabit, type HabitInput } from '@/lib/habit';

import { db } from './client';
import { getSetting } from './data';
import { newRow, softDelete } from './rows';
import { habit, habitLog } from './schema';
import { FAST_HABIT_KEY } from './seed';

const toRow = (input: HabitInput) => {
  const h = cleanHabit(input);
  return { name: h.name, kind: h.kind, form: h.form, hidden: h.hidden, alias: h.hidden ? h.alias : null };
};

export function addHabit(input: HabitInput) {
  const [{ top }] = db.select({ top: max(habit.sortOrder) }).from(habit).where(isNull(habit.deletedAt)).all();
  db.insert(habit)
    .values({ ...newRow(), ...toRow(input), sortOrder: (top ?? -1) + 1 })
    .run();
}

export function updateHabit(id: string, input: HabitInput) {
  db.update(habit)
    .set({ ...toRow(input), updatedAt: Date.now() })
    .where(eq(habit.id, id))
    .run();
}

/** Simpan urutan baru (indeks = sort_order). */
export function saveHabitOrder(ids: string[]) {
  const now = Date.now();
  db.transaction((tx) => {
    ids.forEach((id, i) => tx.update(habit).set({ sortOrder: i, updatedAt: now }).where(eq(habit.id, id)).run());
  });
}

export function deleteHabit(id: string) {
  db.update(habit).set(softDelete()).where(eq(habit.id, id)).run();
}

/** Jumlah catatan sebuah kebiasaan (untuk keterangan saat menghapus). */
export function habitLogCount(id: string) {
  const [{ n }] = db
    .select({ n: count() })
    .from(habitLog)
    .where(and(eq(habitLog.habitId, id), isNull(habitLog.deletedAt)))
    .all();
  return n;
}

export function isFastHabit(id: string) {
  return getSetting<string | null>(FAST_HABIT_KEY, null) === id;
}
