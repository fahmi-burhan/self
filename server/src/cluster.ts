/**
 * Menggabungkan berita yang sama dari beberapa sumber (judul mirip) dan memilih kandidat untuk AI.
 * Logika murni, dites di test/cluster.test.ts.
 */
import type { Category } from './sources.js';

export type Article = { id: number; sourceName: string; category: Category; title: string; snippet: string; url: string; publishedAt: number };

export type Cluster = { id: number; articles: Article[]; category: Category; latest: number };

const STOP = new Set(
  'yang dan di ke dari ini itu untuk dengan pada dalam akan tidak ada atau juga oleh sebagai karena bisa jadi soal kata usai saat jelang hingga terkait lagi masih sudah telah para the a an of to in on for and is are was at by with from as its'.split(' '),
);

export function tokens(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
}

export function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Kelompokkan artikel; judul dengan kemiripan Jaccard ≥ `threshold` dianggap berita yang sama. */
export function clusterArticles(articles: Article[], threshold = 0.45): Cluster[] {
  const clusters: (Cluster & { tok: Set<string> })[] = [];
  for (const a of [...articles].sort((x, y) => y.publishedAt - x.publishedAt)) {
    const tok = tokens(a.title);
    const hit = clusters.find((c) => similarity(c.tok, tok) >= threshold);
    if (hit) {
      hit.articles.push(a);
      hit.latest = Math.max(hit.latest, a.publishedAt);
      for (const w of tok) hit.tok.add(w);
    } else {
      clusters.push({ id: clusters.length + 1, articles: [a], category: a.category, latest: a.publishedAt, tok });
    }
  }
  return clusters.map(({ tok: _tok, ...c }) => ({ ...c, category: mainCategory(c.articles) }));
}

/** Kategori terbanyak dalam kelompok; bila seri, nasional/internasional didahulukan atas viral. */
export function mainCategory(articles: Article[]): Category {
  const count: Record<Category, number> = { nasional: 0, internasional: 0, viral: 0 };
  for (const a of articles) count[a.category]++;
  // sort stabil: urutan awal menjadi pemenang bila jumlahnya sama
  return (['nasional', 'internasional', 'viral'] as Category[]).sort((a, b) => count[b] - count[a])[0];
}

/** Jatah kandidat per kategori agar tiap kelompok terwakili. */
const SHARE: Record<Category, number> = { nasional: 0.45, viral: 0.2, internasional: 0.35 };

/**
 * Pilih kandidat untuk AI: berita yang dimuat banyak sumber didahulukan, lalu yang terbaru,
 * dengan jatah per kategori. Sisa jatah kategori yang kurang diisi kategori lain.
 */
export function pickCandidates(clusters: Cluster[], max: number): Cluster[] {
  const rank = (a: Cluster, b: Cluster) => new Set(b.articles.map((x) => x.sourceName)).size - new Set(a.articles.map((x) => x.sourceName)).size || b.latest - a.latest;
  const picked: Cluster[] = [];
  const rest: Cluster[] = [];
  for (const cat of Object.keys(SHARE) as Category[]) {
    const list = clusters.filter((c) => c.category === cat).sort(rank);
    const n = Math.floor(max * SHARE[cat]);
    picked.push(...list.slice(0, n));
    rest.push(...list.slice(n));
  }
  picked.push(...rest.sort(rank).slice(0, Math.max(0, max - picked.length)));
  return picked;
}
