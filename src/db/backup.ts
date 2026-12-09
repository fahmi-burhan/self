/**
 * Backup (PRD §5.9): ekspor seluruh database ke satu file, dibagikan lewat share sheet Android;
 * impor memulihkan isi dari file backup tanpa menutup koneksi aplikasi.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { dayKey } from '@/lib/days';

import { sqlite } from './client';
import { setSetting } from './data';

/** Tabel data pengguna yang dipulihkan (urutan: induk dulu karena foreign key). */
const TABLES = [
  'setting',
  'app_rule',
  'habit',
  'habit_log',
  'prayer_log',
  'sleep_log',
  'usage_session',
  'monitor_gap',
  'screen_event',
  'journal',
  'reflection',
  'baseline',
  'notif_sample',
];

/** Path sistem file dari URI file:// (untuk perintah SQL). */
const pathOf = (file: File) => decodeURIComponent(file.uri.replace(/^file:\/\//, ''));
const sqlString = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** Buat salinan database yang konsisten (VACUUM INTO aman walau mode WAL), lalu buka share sheet. */
export async function exportBackup() {
  const file = new File(Paths.cache, `self-backup-${dayKey()}.db`);
  if (file.exists) file.delete();
  sqlite.execSync(`VACUUM INTO ${sqlString(pathOf(file))}`);
  setSetting('lastBackupAt', Date.now());
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/x-sqlite3', dialogTitle: 'Simpan backup self' });
  }
  return file.size;
}

export type RestoreResult = { ok: true; rows: number } | { ok: false; reason: string };

/** Pilih file backup lalu salin isinya ke database (kolom yang sama saja, aman untuk backup versi lama). */
export async function importBackup(): Promise<RestoreResult> {
  const picked = await File.pickFileAsync();
  if (picked.canceled || !picked.result) return { ok: false, reason: 'dibatalkan' };

  const copy = new File(Paths.cache, 'self-restore.db');
  if (copy.exists) copy.delete();
  await picked.result.copy(copy);

  try {
    sqlite.execSync(`ATTACH DATABASE ${sqlString(pathOf(copy))} AS bk`);
  } catch {
    return { ok: false, reason: 'File bukan database self.' };
  }
  try {
    const bkTables = new Set(sqlite.getAllSync<{ name: string }>(`SELECT name FROM bk.sqlite_master WHERE type = 'table'`).map((t) => t.name));
    if (!bkTables.has('habit') || !bkTables.has('setting')) return { ok: false, reason: 'File bukan backup self.' };

    const present = TABLES.filter((t) => bkTables.has(t));
    let rows = 0;
    sqlite.withTransactionSync(() => {
      // Hapus dari anak ke induk, lalu isi dari induk ke anak (foreign key habit_log → habit).
      for (const t of [...present].reverse()) sqlite.execSync(`DELETE FROM main.${t}`);
      for (const t of present) {
        const mine = new Set(sqlite.getAllSync<{ name: string }>(`PRAGMA main.table_info(${t})`).map((c) => c.name));
        const cols = sqlite
          .getAllSync<{ name: string }>(`PRAGMA bk.table_info(${t})`)
          .map((c) => c.name)
          .filter((c) => mine.has(c))
          .map((c) => `"${c}"`)
          .join(', ');
        rows += sqlite.runSync(`INSERT INTO main.${t} (${cols}) SELECT ${cols} FROM bk.${t}`).changes;
      }
    });
    return { ok: true, rows };
  } finally {
    sqlite.execSync('DETACH DATABASE bk');
    copy.delete();
  }
}
