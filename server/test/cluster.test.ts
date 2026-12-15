import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clusterArticles, pickCandidates, similarity, tokens, type Article } from '../src/cluster.ts';

let n = 0;
const art = (title: string, sourceName: string, category: Article['category'] = 'nasional', publishedAt = 1000 + n): Article => ({
  id: ++n,
  title,
  sourceName,
  category,
  snippet: '',
  url: `https://x/${n}`,
  publishedAt,
});

test('tokens membuang kata umum dan tanda baca', () => {
  assert.deepEqual([...tokens('DPR Sahkan RUU Penyiaran, Ini Isinya!')].sort(), ['dpr', 'isinya', 'penyiaran', 'ruu', 'sahkan'].sort());
  assert.equal(similarity(new Set(), new Set(['a'])), 0);
});

test('judul mirip dari sumber berbeda digabung, yang beda dipisah', () => {
  const c = clusterArticles([
    art('DPR sahkan RUU Penyiaran jadi undang-undang', 'Antara'),
    art('RUU Penyiaran disahkan DPR jadi undang-undang', 'Tempo'),
    art('Banjir rendam ratusan rumah di Demak', 'Detik'),
  ]);
  assert.equal(c.length, 2);
  const ruu = c.find((x) => x.articles.length === 2)!;
  assert.deepEqual(ruu.articles.map((a) => a.sourceName).sort(), ['Antara', 'Tempo']);
});

test('pickCandidates memberi jatah per kategori dan mendahulukan berita banyak sumber', () => {
  const list = [
    ...Array.from({ length: 10 }, (_, i) => art(`nasional unik ${i} alpha${i}`, 'A', 'nasional')),
    ...Array.from({ length: 10 }, (_, i) => art(`dunia unik ${i} beta${i}`, 'B', 'internasional')),
    art('viral satu gamma', 'C', 'viral'),
  ];
  const clusters = clusterArticles(list);
  const picked = pickCandidates(clusters, 10);
  assert.equal(picked.length, 10);
  assert.ok(picked.some((c) => c.category === 'viral'));
  assert.ok(picked.filter((c) => c.category === 'internasional').length >= 3);

  const multi = clusterArticles([art('gempa besar guncang garut pagi ini', 'A'), art('gempa besar guncang garut pagi', 'B'), art('harga beras naik lagi', 'A', 'nasional', 99999)]);
  assert.equal(pickCandidates(multi, 1)[0].articles.length, 2);
});

test('kategori kelompok = terbanyak, seri didahulukan nasional/internasional', () => {
  const [c] = clusterArticles([art('otsus aceh disepakati dpr hari', 'VIVA', 'viral', 5), art('otsus aceh disepakati dpr', 'Detik', 'nasional', 1)]);
  assert.equal(c.category, 'nasional');
  const [d] = clusterArticles([art('perang sudan memanas lagi kota', 'A', 'internasional'), art('perang sudan memanas lagi', 'B', 'viral'), art('perang sudan memanas kota', 'C', 'viral')]);
  assert.equal(d.category, 'viral');
});
