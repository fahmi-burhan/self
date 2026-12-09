import { count } from 'drizzle-orm';

import { db } from './client';
import { newRow } from './rows';
import { appRule, habit, setting } from './schema';

/** Kebiasaan bawaan (PRD §5.3). Kebiasaan A = contoh kebiasaan tersamar. */
const DEFAULT_HABITS = [
  { name: 'Dhuha', kind: 'baik', form: 'titik' },
  { name: 'Tahajjud', kind: 'baik', form: 'titik' },
  { name: 'Tilawah', kind: 'baik', form: 'durasi' },
  { name: 'Baca kitab', kind: 'baik', form: 'durasi' },
  { name: 'Tidur pagi', kind: 'buruk', form: 'durasi' },
  { name: 'Kebiasaan A', kind: 'buruk', form: 'titik', hidden: true, alias: 'Kebiasaan A' },
] as const;

const DEFAULT_RULES = [
  { packageName: 'com.google.android.youtube', label: 'YouTube' },
  { packageName: 'com.facebook.katana', label: 'Facebook' },
];

export const DEFAULT_SETTINGS: Record<string, unknown> = {
  lockEnabled: true,
};

/** Isi data awal sekali saja, saat tabelnya masih kosong. Aman dipanggil berulang. */
export function seedIfEmpty() {
  const [{ n: habits }] = db.select({ n: count() }).from(habit).all();
  if (habits === 0) {
    db.insert(habit)
      .values(DEFAULT_HABITS.map((h, i) => ({ ...newRow(), ...h, hidden: 'hidden' in h ? h.hidden : false, sortOrder: i })))
      .run();
  }
  const [{ n: rules }] = db.select({ n: count() }).from(appRule).all();
  if (rules === 0) {
    db.insert(appRule)
      .values(DEFAULT_RULES.map((r) => ({ ...newRow(), ...r, mode: 'niat' as const, sessionLimitSec: 300 })))
      .run();
  }
  const existing = new Set(db.select({ key: setting.key }).from(setting).all().map((s) => s.key));
  const missing = Object.entries(DEFAULT_SETTINGS).filter(([k]) => !existing.has(k));
  if (missing.length) {
    db.insert(setting)
      .values(missing.map(([key, value]) => ({ ...newRow(), key, value: JSON.stringify(value) })))
      .run();
  }
}
