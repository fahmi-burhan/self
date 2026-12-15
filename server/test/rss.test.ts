import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { cleanText, parseFeed } from '../src/rss.ts';
import type { Source } from '../src/sources.ts';

const fx = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const src: Source = { id: 's', name: 'Contoh', url: 'x', category: 'nasional' };

test('RSS 2.0: CDATA, HTML, entitas, guid sebagai tautan, item tanpa tautan dilewati', () => {
  const items = parseFeed(fx('rss2.xml'), src);
  assert.equal(items.length, 2);
  assert.equal(items[0].title, 'DPR Sahkan RUU Penyiaran');
  assert.equal(items[0].snippet, 'Rapat paripurna mengesahkan RUU penyiaran.');
  assert.equal(items[0].publishedAt, Date.parse('2026-12-14T18:00:00Z'));
  assert.equal(items[1].title, 'Banjir di Demak & Kudus');
  assert.equal(items[1].url, 'https://contoh.id/b');
  assert.equal(items[1].publishedAt, 0);
});

test('Atom', () => {
  const [it] = parseFeed(fx('atom.xml'), { ...src, category: 'internasional' });
  assert.equal(it.url, 'https://contoh.org/gaza');
  assert.equal(it.category, 'internasional');
  assert.equal(it.snippet, 'Kesepakatan baru.');
});

test('Google Trends: topik jadi judul, berita pertama jadi konteks', () => {
  const items = parseFeed(fx('trends.xml'), { ...src, kind: 'google-trends', category: 'viral' });
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Ramai dicari: gempa garut');
  assert.equal(items[0].url, 'https://contoh.id/gempa');
  assert.match(items[0].snippet, /Gempa M5,2 Guncang Garut · 20000\+ pencarian/);
});

test('cleanText memotong dengan elipsis', () => {
  assert.equal(cleanText('a'.repeat(10), 5), 'aaaa…');
});

test('entitas ganda diuraikan', () => {
  assert.equal(cleanText('Marsh&amp;#039;s &#x2014; &quot;IPL&quot;'), 'Marsh\'s — "IPL"');
});
