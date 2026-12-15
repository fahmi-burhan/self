/**
 * Logika murni untuk data pemantau: membaca antrean dari Kotlin, total per hari,
 * mode observasi 14 hari (PRD §5.1), dan baseline.
 */
import { addDays, dayBounds } from './days';
import { isChoice, parseDigest, type NewsDigest, type ParsedRating } from './news';
import { MERGE_GAP_MS } from './timeline';

export type Intent = 'belajar' | 'hiburan' | 'lainnya';
const INTENTS: readonly string[] = ['belajar', 'hiburan', 'lainnya'];

export type ParsedSession = { packageName: string; label: string; startAt: number; endAt: number; pip: boolean; intent: Intent | null };
export type ParsedIntent = { packageName: string; startAt: number; intent: Intent };
export type ParsedGap = { startAt: number; endAt: number };
export type ParsedPrayer = {
  day: string;
  prayer: 'subuh' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';
  at: number;
  place: 'masjid' | 'lain' | null;
  congregation: boolean | null;
};
const PRAYER_NAMES: readonly string[] = ['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'];
export type ParsedScreen = { at: number; on: boolean };
export type ParsedSleep = { startAt: number; endAt: number; kind: 'malam' | 'pagi'; source: 'terkonfirmasi' };
export type ParsedFast = { day: string; choice: 'niat' | 'tidak' };
export type ParsedNotif = { packageName: string; postedAt: number; title: string; body: string };
export type ParsedLoc = { at: number; lat: number; lng: number; acc: number };

/** Aplikasi keuangan yang boleh direkam (sama dengan WHITELIST di NotifReader.kt). */
export const BANK_APPS: Record<string, string> = {
  'co.id.bankbsi.superapp': 'BSI',
  'id.bni.wondr': 'wondr by BNI',
  'id.dana': 'DANA',
};
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Baca baris antrean (JSON per baris). Baris rusak dilewati dan dihitung di `invalid`. */
export function parseMonitorEvents(lines: string[]) {
  const sessions: ParsedSession[] = [];
  const intents: ParsedIntent[] = [];
  const gaps: ParsedGap[] = [];
  const prayers: ParsedPrayer[] = [];
  const screens: ParsedScreen[] = [];
  const sleeps: ParsedSleep[] = [];
  const fasts: ParsedFast[] = [];
  const notifs: ParsedNotif[] = [];
  const locs: ParsedLoc[] = [];
  const digests: NewsDigest[] = [];
  const ratings: ParsedRating[] = [];
  let invalid = 0;

  for (const line of lines) {
    let e: Record<string, unknown>;
    try {
      e = JSON.parse(line);
    } catch {
      invalid++;
      continue;
    }
    if (e.type === 'session' && typeof e.pkg === 'string' && typeof e.label === 'string' && isNum(e.start) && isNum(e.end) && e.end > e.start) {
      const intent = typeof e.intent === 'string' && INTENTS.includes(e.intent) ? (e.intent as Intent) : null;
      sessions.push({ packageName: e.pkg, label: e.label, startAt: e.start, endAt: e.end, pip: e.pip === true, intent });
    } else if (e.type === 'intent' && typeof e.pkg === 'string' && isNum(e.start) && typeof e.intent === 'string' && INTENTS.includes(e.intent)) {
      intents.push({ packageName: e.pkg, startAt: e.start, intent: e.intent as Intent });
    } else if (e.type === 'gap' && isNum(e.from) && isNum(e.to) && e.to > e.from) {
      gaps.push({ startAt: e.from, endAt: e.to });
    } else if (
      e.type === 'prayer' &&
      typeof e.day === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(e.day) &&
      typeof e.prayer === 'string' &&
      PRAYER_NAMES.includes(e.prayer) &&
      isNum(e.at)
    ) {
      prayers.push({
        day: e.day,
        prayer: e.prayer as ParsedPrayer['prayer'],
        at: e.at,
        place: e.place === 'masjid' || e.place === 'lain' ? e.place : null,
        congregation: typeof e.congregation === 'boolean' ? e.congregation : null,
      });
    } else if (e.type === 'screen' && isNum(e.at) && typeof e.on === 'boolean') {
      screens.push({ at: e.at, on: e.on });
    } else if (e.type === 'sleep' && isNum(e.start) && isNum(e.end) && e.end > e.start && (e.kind === 'malam' || e.kind === 'pagi')) {
      sleeps.push({ startAt: e.start, endAt: e.end, kind: e.kind, source: 'terkonfirmasi' });
    } else if (e.type === 'fast' && typeof e.day === 'string' && DAY_RE.test(e.day) && (e.choice === 'niat' || e.choice === 'tidak')) {
      fasts.push({ day: e.day, choice: e.choice });
    } else if (e.type === 'notif' && typeof e.pkg === 'string' && e.pkg in BANK_APPS && isNum(e.at)) {
      notifs.push({ packageName: e.pkg, postedAt: e.at, title: typeof e.title === 'string' ? e.title : '', body: typeof e.body === 'string' ? e.body : '' });
    } else if (e.type === 'loc' && isNum(e.at) && isNum(e.lat) && isNum(e.lng) && isNum(e.acc) && Math.abs(e.lat) <= 90 && Math.abs(e.lng) <= 180) {
      locs.push({ at: e.at, lat: e.lat, lng: e.lng, acc: e.acc });
    } else if (e.type === 'news' && parseDigest(e.digest)) {
      digests.push(parseDigest(e.digest)!);
    } else if (e.type === 'news_fb' && typeof e.item === 'string' && isChoice(e.choice) && isNum(e.at)) {
      ratings.push({ itemId: e.item, choice: e.choice, at: e.at });
    } else {
      invalid++;
    }
  }
  return { sessions, intents, gaps, prayers, screens, sleeps, fasts, notifs, locs, digests, ratings, invalid };
}

type SessionLike = { label: string; startAt: number; endAt: number; intent: string | null };

const minutes = (ms: number) => Math.round(ms / 60_000);

/** Total menit per niat dalam satu hari (sesi dipotong ke batas hari). */
export function dayTotals(day: string, sessions: SessionLike[]) {
  const [start, end] = dayBounds(day);
  let hiburan = 0;
  let belajar = 0;
  let lainnya = 0;
  let tanpaNiat = 0;
  let tanpaNiatCount = 0;
  let lastNoIntent: SessionLike | null = null;
  for (const s of [...sessions].sort((a, b) => a.startAt - b.startAt)) {
    const ms = Math.min(s.endAt, end) - Math.max(s.startAt, start);
    if (ms <= 0) continue;
    if (s.intent === 'hiburan') hiburan += ms;
    else if (s.intent === 'belajar') belajar += ms;
    else if (s.intent === 'lainnya') lainnya += ms;
    else {
      tanpaNiat += ms;
      // potongan sesi yang sama (jeda ≤ 3 menit) dihitung satu, seperti di linimasa
      const continues = lastNoIntent && lastNoIntent.label === s.label && s.startAt - lastNoIntent.endAt <= MERGE_GAP_MS;
      if (!continues) tanpaNiatCount++;
      lastNoIntent = s;
    }
  }
  return { hiburanMin: minutes(hiburan), belajarMin: minutes(belajar), lainnyaMin: minutes(lainnya), tanpaNiatMin: minutes(tanpaNiat), tanpaNiatCount };
}

/** Bagian status pemantau Kotlin yang dibutuhkan untuk sesi yang sedang berjalan. */
export type LiveStatus = {
  enabled: boolean;
  lastTick: number;
  currentApp: string | null;
  currentPkg: string | null;
  currentIntent: Intent | null;
  currentPip: boolean;
  since: number;
  pausedAt: number;
};

export type LiveSession = {
  id: 'live';
  live: true;
  packageName: string;
  label: string;
  startAt: number;
  endAt: number;
  intent: Intent | null;
  pip: boolean;
};

/** Lewat dari ini sejak tick terakhir, "sekarang" tidak lagi dipakai sebagai akhir sesi. */
const LIVE_FRESH_MS = 60_000;

/**
 * Sesi yang masih berjalan atau sedang jeda di pemantau. Sesi baru masuk antrean (dan database)
 * setelah aplikasinya ditutup lebih dari 3 menit, jadi sebelum itu ditampilkan dari status Kotlin.
 */
export function liveSession(status: LiveStatus, now: number): LiveSession | null {
  if (!status.enabled || !status.currentApp || !status.currentPkg || status.since <= 0) return null;
  const endAt = status.pausedAt > 0 ? status.pausedAt : now - status.lastTick <= LIVE_FRESH_MS ? now : status.lastTick;
  if (endAt - status.since < 5_000) return null;
  return {
    id: 'live',
    live: true,
    packageName: status.currentPkg,
    label: status.currentApp,
    startAt: status.since,
    endAt,
    intent: status.currentIntent,
    pip: status.currentPip,
  };
}

/** Tambahkan sesi berjalan ke daftar sesi, kecuali sudah tersimpan (aplikasi + awal sesi sama). */
export function withLive<T extends { label: string; startAt: number }>(sessions: T[], live: LiveSession | null): (T | LiveSession)[] {
  if (!live || sessions.some((s) => s.label === live.label && s.startAt === live.startAt)) return sessions;
  return [...sessions, live];
}

export const OBSERVATION_DAYS = 14;

export type ObservationState =
  | { status: 'belum' }
  | { status: 'berjalan'; day: number; endDay: string }
  | { status: 'selesai'; endDay: string };

/** Status mode observasi dari tanggal mulainya. */
export function observationState(startDay: string | null, today: string): ObservationState {
  if (!startDay) return { status: 'belum' };
  const endDay = addDays(startDay, OBSERVATION_DAYS - 1);
  if (today > endDay) return { status: 'selesai', endDay };
  let day = 1;
  while (addDays(startDay, day) <= today) day++;
  return { status: 'berjalan', day, endDay };
}

/** Rata-rata menit per hari selama 14 hari observasi (dibulatkan), per niat dan per aplikasi. */
export function computeBaseline(startDay: string, sessions: SessionLike[]) {
  const endDay = addDays(startDay, OBSERVATION_DAYS - 1);
  const [from] = dayBounds(startDay);
  const [, to] = dayBounds(endDay);
  const sum = { hiburan: 0, belajar: 0, tanpaNiat: 0 };
  const perAppMs: Record<string, number> = {};
  for (const s of sessions) {
    const ms = Math.min(s.endAt, to) - Math.max(s.startAt, from);
    if (ms <= 0) continue;
    if (s.intent === 'hiburan') sum.hiburan += ms;
    else if (s.intent === 'belajar') sum.belajar += ms;
    else if (s.intent === null) sum.tanpaNiat += ms;
    perAppMs[s.label] = (perAppMs[s.label] ?? 0) + ms;
  }
  const perDay = (ms: number) => Math.round(ms / 60_000 / OBSERVATION_DAYS);
  return {
    startDay,
    endDay,
    days: OBSERVATION_DAYS,
    hiburanPerDayMin: perDay(sum.hiburan),
    belajarPerDayMin: perDay(sum.belajar),
    tanpaNiatPerDayMin: perDay(sum.tanpaNiat),
    perApp: Object.fromEntries(Object.entries(perAppMs).map(([k, v]) => [k, perDay(v)])),
  };
}

export type Baseline = ReturnType<typeof computeBaseline>;
