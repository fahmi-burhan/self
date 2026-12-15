import { parseMonitorEvents } from './monitor';
import { cleanReasons, normalizeServerUrl, parseDigest } from './news';

const item = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  rank: 2,
  category: 'internasional',
  title: 'Judul',
  summary: 'Ringkas.',
  url: 'https://contoh.id/x',
  sources: ['Antara', 3],
  outside: true,
  ...over,
});

describe('parseDigest', () => {
  it('menerima rekap sah, membuang item rusak, mengurutkan rank', () => {
    const d = parseDigest({ day: '2026-12-15', ai: true, items: [item(), item({ id: 'b', rank: 1, category: 'aneh' }), item({ url: 'javascript:alert(1)' }), null] });
    expect(d?.items.map((i) => i.id)).toEqual(['b', 'a1']);
    expect(d?.items[0].category).toBe('nasional');
    expect(d?.items[1].sources).toEqual(['Antara']);
    expect(d?.ai).toBe(true);
  });
  it('menolak bentuk salah', () => {
    expect(parseDigest(null)).toBeNull();
    expect(parseDigest({ day: 'kemarin', items: [] })).toBeNull();
    expect(parseDigest({ day: '2026-12-15' })).toBeNull();
  });
});

describe('cleanReasons & normalizeServerUrl', () => {
  it('alasan hanya untuk tidak perlu, tanpa ganda dan nilai asing', () => {
    expect(cleanReasons('penting', ['sudah-tahu'])).toEqual([]);
    expect(cleanReasons('tidak', ['sudah-tahu', 'sudah-tahu', 'x'])).toEqual(['sudah-tahu']);
  });
  it('alamat server wajib https kecuali lokal', () => {
    expect(normalizeServerUrl(' https://berita.contoh.id/ ')).toBe('https://berita.contoh.id');
    expect(normalizeServerUrl('http://contoh.id')).toBeNull();
    expect(normalizeServerUrl('http://10.0.2.2:3360')).toBe('http://10.0.2.2:3360');
    expect(normalizeServerUrl('bukan alamat')).toBeNull();
  });
});

describe('antrean kejadian berita', () => {
  it('membaca news dan news_fb', () => {
    const r = parseMonitorEvents([
      JSON.stringify({ type: 'news', day: '2026-12-15', digest: { day: '2026-12-15', ai: false, items: [item()] } }),
      JSON.stringify({ type: 'news', digest: { day: 'x' } }),
      JSON.stringify({ type: 'news_fb', item: 'a1', choice: 'tidak', at: 5 }),
      JSON.stringify({ type: 'news_fb', item: 'a1', choice: 'bagus', at: 5 }),
    ]);
    expect(r.digests).toHaveLength(1);
    expect(r.ratings).toEqual([{ itemId: 'a1', choice: 'tidak', at: 5 }]);
    expect(r.invalid).toBe(2);
  });
});
