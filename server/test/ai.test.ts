import assert from 'node:assert/strict';
import { test } from 'node:test';

import { acceptSelection, extractJson, MAX_ITEMS, renderCandidates, selectFallback } from '../src/ai.ts';
import { clusterArticles, type Article } from '../src/cluster.ts';

const arts: Article[] = Array.from({ length: 14 }, (_, i) => ({
  id: i + 1,
  title: `Berita ke ${i} topik${i}`,
  sourceName: i % 2 ? 'Antara' : 'Tempo',
  category: i < 8 ? 'nasional' : i < 12 ? 'internasional' : 'viral',
  snippet: `cuplikan ${i}`,
  url: `https://x/${i}`,
  publishedAt: 1000 + i,
}));
const clusters = clusterArticles(arts);

test('acceptSelection membuang id asing dan ganda, membatasi jumlah, memotong teks panjang', () => {
  const ids = clusters.map((c) => c.id);
  const raw = {
    items: [
      { candidate_id: 999, title: 'x', summary: 'y', outside: false },
      { candidate_id: ids[0], title: 'A', summary: 'S'.repeat(700), outside: true },
      { candidate_id: ids[0], title: 'ganda', summary: 'y', outside: false },
      { candidate_id: ids[1], title: '  ', summary: 'y', outside: false },
      ...ids.slice(2).map((id) => ({ candidate_id: id, title: `t${id}`, summary: 's', outside: false })),
    ],
  };
  const out = acceptSelection(raw, clusters);
  assert.equal(out.length, MAX_ITEMS);
  assert.equal(out[0].cluster.id, ids[0]);
  assert.equal(out[0].outside, true);
  assert.equal(out[0].summary.length, 600);
  assert.ok(!out.some((s) => s.title === 'ganda'));
});

test('renderCandidates memuat id, kategori, sumber, judul, cuplikan', () => {
  const text = renderCandidates(clusters.slice(0, 1));
  assert.match(text, /^\[\d+\] \(\w+; 1 sumber: \w+\)\n  judul: .+\n  cuplikan: .+/);
});

test('selectFallback: 8 berita dengan jatah kategori', () => {
  const out = selectFallback(clusters);
  assert.equal(out.length, 8);
  assert.equal(out.filter((s) => s.cluster.category === 'viral').length, 1);
  assert.equal(out.filter((s) => s.cluster.category === 'internasional').length, 3);
});

test('extractJson menerima blok kode dan teks di sekitar, menolak yang rusak', () => {
  assert.deepEqual(extractJson('Berikut:\n```json\n{"items":[]}\n```'), { items: [] });
  assert.equal(extractJson('tidak ada json'), null);
  assert.equal(extractJson('{"items": [}'), null);
});
