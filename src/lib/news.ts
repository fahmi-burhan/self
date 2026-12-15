/**
 * Rekap berita (M5b, PRD §5.13): bentuk data dari server dan validasinya. Logika murni, dites.
 * Yang dikirim ke server hanya ID berita + penilaian + alasan.
 */
export type NewsChoice = 'penting' | 'biasa' | 'tidak';
export const NEWS_CHOICES: { value: NewsChoice; label: string }[] = [
  { value: 'penting', label: 'Penting' },
  { value: 'biasa', label: 'Biasa' },
  { value: 'tidak', label: 'Tidak perlu' },
];

export type NewsReason = 'topik-tidak-relevan' | 'sudah-tahu' | 'judul-memancing';
export const NEWS_REASONS: { value: NewsReason; label: string }[] = [
  { value: 'topik-tidak-relevan', label: 'Topik tidak relevan' },
  { value: 'sudah-tahu', label: 'Sudah tahu' },
  { value: 'judul-memancing', label: 'Judul memancing' },
];

export type NewsItem = {
  id: string;
  rank: number;
  category: 'nasional' | 'viral' | 'internasional';
  title: string;
  summary: string;
  url: string;
  sources: string[];
  outside: boolean;
};
export type NewsDigest = { day: string; ai: boolean; items: NewsItem[] };

export type ParsedRating = { itemId: string; choice: NewsChoice; at: number };

const CATS = ['nasional', 'viral', 'internasional'];
const isStr = (v: unknown): v is string => typeof v === 'string';

/** Validasi rekap dari server; item yang rusak dibuang. null bila bentuknya salah. */
export function parseDigest(v: unknown): NewsDigest | null {
  if (!v || typeof v !== 'object') return null;
  const d = v as Record<string, unknown>;
  if (!isStr(d.day) || !/^\d{4}-\d{2}-\d{2}$/.test(d.day) || !Array.isArray(d.items)) return null;
  const items: NewsItem[] = [];
  for (const raw of d.items) {
    if (!raw || typeof raw !== 'object') continue;
    const it = raw as Record<string, unknown>;
    if (!isStr(it.id) || !isStr(it.title) || !isStr(it.summary) || !isStr(it.url) || !/^https?:\/\//.test(it.url)) continue;
    items.push({
      id: it.id,
      rank: typeof it.rank === 'number' ? it.rank : items.length + 1,
      category: (CATS.includes(it.category as string) ? it.category : 'nasional') as NewsItem['category'],
      title: it.title,
      summary: it.summary,
      url: it.url,
      sources: Array.isArray(it.sources) ? it.sources.filter(isStr) : [],
      outside: it.outside === true,
    });
  }
  return { day: d.day, ai: d.ai === true, items: items.sort((a, b) => a.rank - b.rank) };
}

export function isChoice(v: unknown): v is NewsChoice {
  return v === 'penting' || v === 'biasa' || v === 'tidak';
}

/** Alasan hanya berlaku untuk "tidak perlu". */
export function cleanReasons(choice: NewsChoice, reasons: string[]): NewsReason[] {
  if (choice !== 'tidak') return [];
  const ok = NEWS_REASONS.map((r) => r.value as string);
  return [...new Set(reasons.filter((r) => ok.includes(r)))] as NewsReason[];
}

/** Alamat server: wajib https, kecuali alamat lokal untuk uji. Kembalikan versi tanpa garis miring akhir, atau null. */
export function normalizeServerUrl(input: string): string | null {
  const s = input.trim().replace(/\/+$/, '');
  if (!/^https:\/\/[^\s/]+(\/[^\s]*)?$/.test(s) && !/^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?$/.test(s)) return null;
  return s;
}
