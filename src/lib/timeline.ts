/**
 * Menyusun linimasa satu hari dari data mentah (kebiasaan, shalat, tidur, sesi aplikasi).
 * Logika murni tanpa database, supaya bisa dites.
 */
import { dayBounds, formatDuration, hm } from './days';
import { prayerPlaceLabel } from './prayer';

export type TimelineKind = 'shalat' | 'tidur' | 'app' | 'habit' | 'gap';

export type TimelineItem = {
  id: string;
  /** semua baris yang digabung jadi item ini (sesi aplikasi yang terputus sebentar) */
  ids?: string[];
  /** sumber baris, untuk hapus/ubah */
  source: 'habit_log' | 'prayer_log' | 'sleep_log' | 'usage_session' | 'monitor_gap';
  kind: TimelineKind;
  /** jam mulai dalam hari ini (dipotong ke 00.00 bila mulai kemarin) */
  time: string;
  title: string;
  meta: string;
  locked: boolean;
  /** sesi aplikasi yang masih berjalan (belum tersimpan, tidak bisa dihapus) */
  live?: boolean;
  /** rentang untuk garis hari, sudah dipotong ke batas hari */
  segment: { start: number; end: number };
};

export type TimelineInput = {
  habits: { id: string; name: string; alias: string | null; hidden: boolean; kind: 'baik' | 'buruk' | 'netral'; form: 'titik' | 'durasi'; deletedAt?: number | null }[];
  habitLogs: { id: string; habitId: string; startAt: number; endAt: number | null; note: string | null }[];
  prayers: { id: string; prayer: 'subuh' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya'; at: number; place: 'masjid' | 'lain' | null; congregation: boolean | null; qabliyah: boolean; badiyah?: boolean; note?: string | null }[];
  sleeps: { id: string; startAt: number; endAt: number; kind: 'malam' | 'pagi' | 'siang'; source: string }[];
  sessions: { id: string; label: string; startAt: number; endAt: number; intent: string | null; pip: boolean; live?: boolean }[];
  gaps: { id: string; startAt: number; endAt: number }[];
};

const PRAYER_NAME = { subuh: 'Subuh', dzuhur: 'Dzuhur', ashar: 'Ashar', maghrib: 'Maghrib', isya: 'Isya' } as const;
const SLEEP_NAME = { malam: 'Tidur malam', pagi: 'Tidur pagi', siang: 'Tidur siang' } as const;
/** Titik waktu digambar sebagai segmen 8 menit agar tetap terlihat di garis hari. */
const POINT_MS = 8 * 60_000;
/** Sesi aplikasi yang sama dengan jeda sependek ini digabung (sama dengan RESUME_GRACE_MS di Kotlin). */
export const MERGE_GAP_MS = 3 * 60_000;

type Session = TimelineInput['sessions'][number];

/** Gabungkan sesi aplikasi yang sama bila jedanya ≤ MERGE_GAP_MS dan niatnya tidak bertentangan. */
export function mergeSessions(sessions: Session[]): (Session & { ids: string[] })[] {
  const sorted = [...sessions].sort((a, b) => a.startAt - b.startAt);
  const out: (Session & { ids: string[] })[] = [];
  for (const s of sorted) {
    const last = out[out.length - 1];
    const compatible = last && last.label === s.label && (last.intent === null || s.intent === null || last.intent === s.intent);
    if (compatible && s.startAt - last.endAt <= MERGE_GAP_MS) {
      last.endAt = Math.max(last.endAt, s.endAt);
      last.intent = last.intent ?? s.intent;
      last.pip = last.pip || s.pip;
      last.live = last.live || s.live;
      last.ids.push(s.id);
    } else {
      out.push({ ...s, ids: [s.id] });
    }
  }
  return out;
}

export function buildTimeline(day: string, input: TimelineInput): TimelineItem[] {
  const [dayStart, dayEnd] = dayBounds(day);
  const overlaps = (s: number, e: number) => s < dayEnd && e > dayStart;
  const clip = (s: number, e: number) => ({ start: Math.max(s, dayStart), end: Math.min(e, dayEnd) });
  const range = (s: number, e: number) => {
    const from = s < dayStart ? `sejak kemarin ${hm(s)}` : hm(s);
    const to = e > dayEnd ? `besok ${hm(e)}` : hm(e);
    return `${from}–${to} · ${formatDuration(e - s)}`;
  };
  const items: TimelineItem[] = [];
  const habitById = new Map(input.habits.map((h) => [h.id, h]));

  for (const log of input.habitLogs) {
    const end = log.endAt ?? log.startAt + POINT_MS;
    if (!overlaps(log.startAt, end)) continue;
    const h = habitById.get(log.habitId);
    const seg = clip(log.startAt, end);
    items.push({
      id: log.id,
      source: 'habit_log',
      kind: 'habit',
      time: hm(seg.start),
      title: h ? (h.hidden ? (h.alias ?? 'Tersamar') : h.name) : 'Kebiasaan',
      meta: log.endAt ? range(log.startAt, log.endAt) : 'dicatat',
      locked: !!h?.hidden,
      segment: seg,
    });
  }

  for (const p of input.prayers) {
    if (!overlaps(p.at, p.at + POINT_MS)) continue;
    const meta = [prayerPlaceLabel(p), p.qabliyah ? 'qabliyah' : null, p.badiyah ? "ba'diyah" : null, p.note?.trim() || null].filter(Boolean).join(' · ');
    items.push({
      id: p.id,
      source: 'prayer_log',
      kind: 'shalat',
      time: hm(p.at),
      title: PRAYER_NAME[p.prayer],
      meta: meta.charAt(0).toUpperCase() + meta.slice(1),
      locked: false,
      segment: clip(p.at, p.at + POINT_MS),
    });
  }

  for (const s of input.sleeps) {
    if (!overlaps(s.startAt, s.endAt)) continue;
    const seg = clip(s.startAt, s.endAt);
    items.push({
      id: s.id,
      source: 'sleep_log',
      kind: 'tidur',
      time: hm(seg.start),
      title: SLEEP_NAME[s.kind],
      meta: `${range(s.startAt, s.endAt)} · ${s.source}`,
      locked: false,
      segment: seg,
    });
  }

  for (const u of mergeSessions(input.sessions)) {
    if (!overlaps(u.startAt, u.endAt)) continue;
    const seg = clip(u.startAt, u.endAt);
    items.push({
      id: u.id,
      ids: u.ids,
      source: 'usage_session',
      kind: 'app',
      time: hm(seg.start),
      title: u.label,
      meta: `${hm(u.startAt)}–${hm(u.endAt)} · ${formatDuration(u.endAt - u.startAt)} · ${u.intent ?? 'belum diberi niat'}${u.pip ? ' · jendela kecil' : ''}${u.live ? ' · masih berjalan' : ''}`,
      locked: false,
      live: u.live,
      segment: seg,
    });
  }

  for (const g of input.gaps) {
    if (!overlaps(g.startAt, g.endAt)) continue;
    const seg = clip(g.startAt, g.endAt);
    items.push({
      id: g.id,
      source: 'monitor_gap',
      kind: 'gap',
      time: hm(seg.start),
      title: 'Tidak tercatat',
      meta: `Pemantau tidak berjalan · ${hm(g.startAt)}–${hm(g.endAt)}`,
      locked: false,
      segment: seg,
    });
  }

  return items.sort((a, b) => a.segment.start - b.segment.start || a.title.localeCompare(b.title));
}
