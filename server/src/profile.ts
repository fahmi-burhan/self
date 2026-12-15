/**
 * Profil selera dari penilaian (PRD §5.13): dihitung ulang setiap kali rekap dibuat, tanpa panggilan AI.
 * Isinya ringkasan angka per kategori/sumber, alasan yang sering dipilih, dan contoh judul terbaru.
 */
import type { DB } from './db.js';

export type Choice = 'penting' | 'biasa' | 'tidak';
export const REASONS = ['topik-tidak-relevan', 'sudah-tahu', 'judul-memancing'] as const;
export type Reason = (typeof REASONS)[number];

export type FeedbackRow = { title: string; category: string; sources: string[]; choice: Choice; reasons: Reason[]; at: number };

const REASON_LABEL: Record<Reason, string> = { 'topik-tidak-relevan': 'topik tidak relevan', 'sudah-tahu': 'sudah tahu', 'judul-memancing': 'judul memancing' };

export function readFeedback(db: DB, limitDays = 90, now = Date.now()): FeedbackRow[] {
  const rows = db
    .prepare(
      `SELECT i.title, i.category, i.sources, f.choice, f.reasons, f.at
       FROM feedback f JOIN digest_item i ON i.id = f.item_id
       WHERE f.at >= ? ORDER BY f.at DESC`,
    )
    .all(now - limitDays * 24 * 3600_000) as { title: string; category: string; sources: string; choice: Choice; reasons: string; at: number }[];
  return rows.map((r) => ({ ...r, sources: JSON.parse(r.sources), reasons: JSON.parse(r.reasons) }));
}

/** Teks profil untuk prompt; kosong bila belum ada penilaian. */
export function buildProfile(rows: FeedbackRow[]): string {
  if (rows.length === 0) return '';
  const lines: string[] = [`Penilaian ${rows.length} berita dalam 90 hari terakhir.`];
  const tally = (key: (r: FeedbackRow) => string[]) => {
    const m = new Map<string, Record<Choice, number>>();
    for (const r of rows) for (const k of key(r)) {
      const t = m.get(k) ?? { penting: 0, biasa: 0, tidak: 0 };
      t[r.choice]++;
      m.set(k, t);
    }
    return [...m.entries()].map(([k, t]) => `${k}: ${t.penting} penting, ${t.biasa} biasa, ${t.tidak} tidak perlu`);
  };
  lines.push('Per kategori: ' + tally((r) => [r.category]).join('; '));
  lines.push('Per sumber: ' + tally((r) => r.sources).join('; '));
  const reasons = new Map<string, number>();
  for (const r of rows) for (const x of r.reasons) reasons.set(x, (reasons.get(x) ?? 0) + 1);
  if (reasons.size) lines.push('Alasan "tidak perlu" yang dipilih: ' + [...reasons.entries()].map(([k, n]) => `${REASON_LABEL[k as Reason] ?? k} ${n}×`).join(', '));
  const ex = (c: Choice, n: number) => rows.filter((r) => r.choice === c).slice(0, n).map((r) => `- ${r.title}`);
  const penting = ex('penting', 12);
  const tidak = ex('tidak', 12);
  if (penting.length) lines.push('Contoh yang dinilai PENTING:', ...penting);
  if (tidak.length) lines.push('Contoh yang dinilai TIDAK PERLU:', ...tidak);
  return lines.join('\n');
}
