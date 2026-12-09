import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

/** Satu koneksi untuk seluruh aplikasi. enableChangeListener dibutuhkan useLiveQuery. */
export const sqlite = openDatabaseSync('self.db', { enableChangeListener: true });
sqlite.execSync('PRAGMA journal_mode = WAL;');
sqlite.execSync('PRAGMA foreign_keys = ON;');

export const db = drizzle(sqlite, { schema });
