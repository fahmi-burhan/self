import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';

import { createApp } from '../src/app.ts';
import type { Cluster } from '../src/cluster.ts';
import type { Config } from '../src/config.ts';
import { openDb } from '../src/db.ts';
import { buildDigest, collect } from '../src/digest.ts';
import { buildProfile, readFeedback } from '../src/profile.ts';
import type { Source } from '../src/sources.ts';

const TOKEN = 't'.repeat(32);
const config: Config = { port: 0, dbPath: ':memory:', apiToken: TOKEN, model: 'claude-haiku-5-5', aiBaseUrl: '', maxCandidates: 50 };
const db = openDb(':memory:');
const NOW = Date.parse('2026-12-15T00:00:00Z');
let base = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

const sources: Source[] = [
  { id: 'a', name: 'Antara', url: 'a', category: 'nasional' },
  { id: 'b', name: 'Al Jazeera', url: 'b', category: 'internasional' },
  { id: 'rusak', name: 'Rusak', url: 'c', category: 'viral' },
];
const fetcher = async (s: Source) => {
  if (s.id === 'rusak') throw new Error('HTTP 500');
  return Array.from({ length: 6 }, (_, i) => ({
    sourceId: s.id,
    sourceName: s.name,
    category: s.category,
    url: `https://${s.id}/${i}`,
    title: `${s.name} topik${i}${s.id} kejadian${i}x`,
    snippet: 'cuplikan',
    publishedAt: NOW - i * 3600_000,
  }));
};

before(async () => {
  const logs: string[] = [];
  await buildDigest(db, config, '2026-12-15', (m) => logs.push(m), {
    now: NOW,
    collectFn: (d, log) => collect(d, log, sources, fetcher, NOW),
    select: async (cands: Cluster[]) => ({
      items: cands.slice(0, 6).map((c, i) => ({ cluster: c, title: `Judul ${i}`, summary: 'Ringkasan.', outside: i === 5 })),
      model: 'claude-haiku-5-5',
      inputTokens: 100,
      outputTokens: 50,
    }),
  });
  assert.ok(logs.some((l) => l.includes('sumber rusak gagal')));
  server = createApp(db, TOKEN).listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const auth = { authorization: `Bearer ${TOKEN}` };

test('tanpa token ditolak, /health terbuka', async () => {
  assert.equal((await fetch(`${base}/digest/2026-12-15`)).status, 401);
  assert.equal((await fetch(`${base}/digest/2026-12-15`, { headers: { authorization: 'Bearer salah' } })).status, 401);
  assert.equal((await fetch(`${base}/health`)).status, 200);
});

test('GET /digest/:day dan /digests', async () => {
  const res = await fetch(`${base}/digest/2026-12-15`, { headers: auth });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.ai, true);
  assert.equal(d.items.length, 6);
  assert.equal(d.items[5].outside, true);
  assert.deepEqual(d.items[0].sources.length, 1);
  assert.equal((await fetch(`${base}/digest/2026-12-14`, { headers: auth })).status, 404);
  assert.equal((await fetch(`${base}/digest/kemarin`, { headers: auth })).status, 400);
  const list = await (await fetch(`${base}/digests?from=2026-12-01`, { headers: auth })).json();
  assert.equal(list.digests.length, 1);
});

test('POST /feedback menyimpan, menimpa yang lebih baru saja, dan masuk profil', async () => {
  const d = await (await fetch(`${base}/digest/2026-12-15`, { headers: auth })).json();
  const post = (body: unknown) => fetch(`${base}/feedback`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(body) });

  assert.equal((await post({ items: [{ itemId: 'bukan-uuid', choice: 'penting', at: 1 }] })).status, 400);
  const r = await (
    await post({
      items: [
        { itemId: d.items[0].id, choice: 'tidak', reasons: ['judul-memancing'], at: NOW + 10 },
        { itemId: d.items[1].id, choice: 'penting', reasons: ['sudah-tahu'], at: NOW + 10 },
        { itemId: '00000000-0000-4000-8000-000000000000', choice: 'biasa', at: NOW },
      ],
    })
  ).json();
  assert.equal(r.saved, 2);
  assert.equal(r.unknown.length, 1);
  // penilaian lama tidak menimpa yang baru
  await post({ items: [{ itemId: d.items[0].id, choice: 'penting', at: NOW + 5 }] });

  const rows = readFeedback(db, 90, NOW + 100);
  assert.equal(rows.find((x) => x.title === 'Judul 0')?.choice, 'tidak');
  assert.deepEqual(rows.find((x) => x.title === 'Judul 1')?.reasons, []); // alasan hanya untuk "tidak perlu"
  const profile = buildProfile(rows);
  assert.match(profile, /judul memancing 1×/);
  assert.match(profile, /TIDAK PERLU:\n- Judul 0/);
});

test('rekap kedua tidak memakai artikel yang sudah pernah masuk rekap', async () => {
  const d = await buildDigest(db, config, '2026-12-16', () => {}, {
    now: NOW + 3600_000,
    collectFn: async () => 0,
    select: async () => {
      throw new Error('API mati');
    },
  });
  assert.equal(d.ai, false);
  const used = new Set((await (await fetch(`${base}/digest/2026-12-15`, { headers: auth })).json()).items.map((i: { url: string }) => i.url));
  assert.ok(d.items.every((i) => !used.has(i.url)));
});

test('rekap ulang hari yang sama boleh memakai artikel rekap lamanya', async () => {
  const before = (await (await fetch(`${base}/digest/2026-12-16`, { headers: auth })).json()).items.length;
  const d = await buildDigest(db, config, '2026-12-16', () => {}, { now: NOW + 3600_000, collectFn: async () => 0, select: async () => { throw new Error('x'); } });
  assert.equal(d.items.length, before);
});
