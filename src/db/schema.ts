/**
 * Skema database lokal Fase 1 (PRD §9).
 *
 * Konvensi (persiapan sync Fase 4):
 * - setiap tabel punya `id` UUID (teks), `created_at`, `updated_at`, `deleted_at`
 * - waktu disimpan sebagai epoch milidetik (integer)
 * - `day` = tanggal lokal "YYYY-MM-DD" untuk data per hari (shalat, jurnal)
 * - hapus = isi `deleted_at` (soft delete), bukan menghapus baris
 */
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const meta = {
  id: text('id').primaryKey(),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  deletedAt: integer('deleted_at'),
};

/** Pengaturan kunci-nilai (nilai disimpan sebagai JSON). */
export const setting = sqliteTable(
  'setting',
  {
    ...meta,
    key: text('key').notNull(),
    value: text('value').notNull(),
  },
  (t) => [uniqueIndex('setting_key_idx').on(t.key)],
);

/** Aturan pemantau per aplikasi (M4). */
export const appRule = sqliteTable(
  'app_rule',
  {
    ...meta,
    packageName: text('package_name').notNull(),
    label: text('label').notNull(),
    mode: text('mode', { enum: ['niat', 'hiburan', 'catat'] }).notNull(),
    sessionLimitSec: integer('session_limit_sec').notNull(),
    dailyLimitSec: integer('daily_limit_sec'),
  },
  (t) => [uniqueIndex('app_rule_package_idx').on(t.packageName)],
);

/** Sesi aplikasi yang dipantau (M4). */
export const usageSession = sqliteTable(
  'usage_session',
  {
    ...meta,
    packageName: text('package_name').notNull(),
    label: text('label').notNull(),
    startAt: integer('start_at').notNull(),
    endAt: integer('end_at').notNull(),
    intent: text('intent', { enum: ['belajar', 'hiburan', 'lainnya'] }),
    pip: integer('pip', { mode: 'boolean' }).notNull().default(false),
  },
  (t) => [
    index('usage_session_start_idx').on(t.startAt),
    // satu sesi per aplikasi per jam mulai: impor antrean yang terulang tidak membuat duplikat
    uniqueIndex('usage_session_pkg_start_idx').on(t.packageName, t.startAt),
  ],
);

/** Layar nyala/mati, bahan perkiraan tidur (M6). Disimpan 30 hari. */
export const screenEvent = sqliteTable(
  'screen_event',
  {
    ...meta,
    at: integer('at').notNull(),
    on: integer('on', { mode: 'boolean' }).notNull(),
  },
  (t) => [uniqueIndex('screen_event_at_idx').on(t.at, t.on)],
);

/** Rentang waktu saat pemantau tidak berjalan (ditampilkan jujur sebagai "tidak tercatat"). */
export const monitorGap = sqliteTable(
  'monitor_gap',
  {
    ...meta,
    startAt: integer('start_at').notNull(),
    endAt: integer('end_at').notNull(),
  },
  (t) => [uniqueIndex('monitor_gap_start_idx').on(t.startAt)],
);

/** Daftar kebiasaan. `hidden` = tersamar: hanya `alias` yang tampil di luar aplikasi yang terbuka. */
export const habit = sqliteTable('habit', {
  ...meta,
  name: text('name').notNull(),
  alias: text('alias'),
  hidden: integer('hidden', { mode: 'boolean' }).notNull().default(false),
  kind: text('kind', { enum: ['baik', 'buruk', 'netral'] }).notNull(),
  form: text('form', { enum: ['titik', 'durasi'] }).notNull(),
  source: text('source', { enum: ['manual', 'turunan', 'otomatis'] }).notNull().default('manual'),
  sortOrder: integer('sort_order').notNull().default(0),
});

/** Catatan kebiasaan. `endAt` kosong untuk kebiasaan berbentuk titik waktu. */
export const habitLog = sqliteTable(
  'habit_log',
  {
    ...meta,
    habitId: text('habit_id')
      .notNull()
      .references(() => habit.id),
    startAt: integer('start_at').notNull(),
    endAt: integer('end_at'),
    note: text('note'),
  },
  (t) => [index('habit_log_start_idx').on(t.startAt)],
);

/** Catatan shalat (M5). */
export const prayerLog = sqliteTable(
  'prayer_log',
  {
    ...meta,
    day: text('day').notNull(),
    prayer: text('prayer', { enum: ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'] }).notNull(),
    at: integer('at').notNull(),
    // kosong = "Sudah shalat" diketuk tapi tempat belum dipilih
    place: text('place', { enum: ['masjid', 'lain'] }),
    congregation: integer('congregation', { mode: 'boolean' }),
    qabliyah: integer('qabliyah', { mode: 'boolean' }).notNull().default(false),
    badiyah: integer('badiyah', { mode: 'boolean' }).notNull().default(false),
    note: text('note'),
  },
  (t) => [index('prayer_log_day_idx').on(t.day)],
);

/** Tidur (M6). */
export const sleepLog = sqliteTable(
  'sleep_log',
  {
    ...meta,
    startAt: integer('start_at').notNull(),
    endAt: integer('end_at').notNull(),
    kind: text('kind', { enum: ['malam', 'pagi', 'siang'] }).notNull(),
    source: text('source', { enum: ['estimasi', 'terkonfirmasi', 'manual'] }).notNull(),
  },
  (t) => [index('sleep_log_end_idx').on(t.endAt)],
);

/** Jurnal harian (M7): satu entri per hari. */
export const journal = sqliteTable(
  'journal',
  {
    ...meta,
    day: text('day').notNull(),
    body: text('body').notNull(),
    prompt: text('prompt'),
  },
  (t) => [uniqueIndex('journal_day_idx').on(t.day)],
);

/** Refleksi muhasabah pekanan (M7). `weekStart` = Senin pekan itu. */
export const reflection = sqliteTable(
  'reflection',
  {
    ...meta,
    weekStart: text('week_start').notNull(),
    gratitude: text('gratitude'),
    improve: text('improve'),
    intention: text('intention'),
  },
  (t) => [uniqueIndex('reflection_week_idx').on(t.weekStart)],
);

/** Ringkasan 14 hari mode observasi (M4). */
export const baseline = sqliteTable('baseline', {
  ...meta,
  startDay: text('start_day').notNull(),
  endDay: text('end_day').notNull(),
  data: text('data').notNull(),
});

/** Sampel mentah notifikasi bank (M8); hanya di HP, kedaluwarsa 90 hari. */
export const notifSample = sqliteTable('notif_sample', {
  ...meta,
  packageName: text('package_name').notNull(),
  postedAt: integer('posted_at').notNull(),
  title: text('title'),
  body: text('body'),
  expiresAt: integer('expires_at').notNull(),
});

/**
 * Tempat yang ditandai sendiri (M5a, PRD §5.12). Koordinat hanya di HP, tidak pernah ke server.
 * `radius` dalam meter.
 */
export const place = sqliteTable('place', {
  ...meta,
  name: text('name').notNull(),
  kind: text('kind', { enum: ['masjid', 'rumah', 'kerja', 'lain'] }).notNull(),
  lat: real('lat').notNull(),
  lng: real('lng').notNull(),
  radius: integer('radius').notNull(),
});

/** Titik lokasi mentah dari pemantau (M5a). Disimpan 14 hari, lalu diringkas ke place_visit. */
export const locationPoint = sqliteTable(
  'location_point',
  {
    ...meta,
    at: integer('at').notNull(),
    lat: real('lat').notNull(),
    lng: real('lng').notNull(),
    /** akurasi dalam meter */
    acc: real('acc').notNull(),
  },
  (t) => [uniqueIndex('location_point_at_idx').on(t.at)],
);

/** Persinggahan hari-hari yang titik mentahnya sudah dihapus (lebih dari 14 hari). */
export const placeVisit = sqliteTable(
  'place_visit',
  {
    ...meta,
    /** kosong = tempat belum dinamai saat diringkas */
    placeId: text('place_id'),
    startAt: integer('start_at').notNull(),
    endAt: integer('end_at').notNull(),
    lat: real('lat').notNull(),
    lng: real('lng').notNull(),
  },
  (t) => [uniqueIndex('place_visit_start_idx').on(t.startAt)],
);

export type Habit = typeof habit.$inferSelect;
export type HabitLog = typeof habitLog.$inferSelect;
export type PrayerLog = typeof prayerLog.$inferSelect;
export type SleepLog = typeof sleepLog.$inferSelect;
export type UsageSession = typeof usageSession.$inferSelect;

/** Berita dari rekap harian (M5b). `id` = ID berita dari server; disimpan 30 hari. */
export const newsItem = sqliteTable(
  'news_item',
  {
    ...meta,
    day: text('day').notNull(),
    rank: integer('rank').notNull(),
    category: text('category', { enum: ['nasional', 'viral', 'internasional'] }).notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    url: text('url').notNull(),
    /** JSON string[] nama sumber */
    sources: text('sources').notNull(),
    outside: integer('outside', { mode: 'boolean' }).notNull(),
  },
  (t) => [index('news_item_day_idx').on(t.day, t.rank)],
);

/** Penilaian berita (M5b). `sent_at` kosong = masih di antrean kirim ke server. */
export const newsFeedback = sqliteTable(
  'news_feedback',
  {
    ...meta,
    itemId: text('item_id').notNull(),
    choice: text('choice', { enum: ['penting', 'biasa', 'tidak'] }).notNull(),
    /** JSON NewsReason[] (hanya untuk "tidak") */
    reasons: text('reasons').notNull(),
    at: integer('at').notNull(),
    sentAt: integer('sent_at'),
  },
  (t) => [uniqueIndex('news_feedback_item_idx').on(t.itemId)],
);
