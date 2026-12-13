import { atTime, dayBounds } from './days';
import { buildTimeline, type TimelineInput } from './timeline';

const DAY = '2026-12-02';
const empty: TimelineInput = { habits: [], habitLogs: [], prayers: [], sleeps: [], sessions: [], gaps: [] };
const habitDhuha = { id: 'h1', name: 'Dhuha', alias: null, hidden: false, kind: 'baik' as const, form: 'titik' as const };
const habitA = { id: 'h2', name: 'Kebiasaan A', alias: 'Kebiasaan A', hidden: true, kind: 'buruk' as const, form: 'titik' as const };
const habitTilawah = { id: 'h3', name: 'Tilawah', alias: null, hidden: false, kind: 'baik' as const, form: 'durasi' as const };

describe('buildTimeline', () => {
  it('kosong bila tidak ada data', () => {
    expect(buildTimeline(DAY, empty)).toEqual([]);
  });

  it('urut berdasarkan jam mulai dan memberi segmen garis hari', () => {
    const items = buildTimeline(DAY, {
      ...empty,
      habits: [habitDhuha, habitTilawah],
      habitLogs: [
        { id: 'l1', habitId: 'h1', startAt: atTime(DAY, '07.35'), endAt: null, note: null },
        { id: 'l2', habitId: 'h3', startAt: atTime(DAY, '04.32'), endAt: atTime(DAY, '04.50'), note: null },
      ],
    });
    expect(items.map((i) => i.title)).toEqual(['Tilawah', 'Dhuha']);
    expect(items[0].meta).toBe('04.32–04.50 · 18 mnt');
    expect(items[1].meta).toBe('dicatat');
    // titik waktu tetap punya segmen kecil agar terlihat di garis hari
    expect(items[1].segment.end).toBeGreaterThan(items[1].segment.start);
  });

  it('tidur yang melewati tengah malam dipotong ke batas hari', () => {
    const [start] = dayBounds(DAY);
    const items = buildTimeline(DAY, {
      ...empty,
      sleeps: [{ id: 's1', startAt: atTime('2026-12-01', '22.48'), endAt: atTime(DAY, '03.58'), kind: 'malam', source: 'terkonfirmasi' }],
    });
    expect(items).toHaveLength(1);
    expect(items[0].segment.start).toBe(start);
    expect(items[0].time).toBe('00.00');
    expect(items[0].meta).toContain('sejak kemarin 22.48');
  });

  it('kebiasaan tersamar diberi tanda lock', () => {
    const items = buildTimeline(DAY, {
      ...empty,
      habits: [habitA],
      habitLogs: [{ id: 'l1', habitId: 'h2', startAt: atTime(DAY, '23.10'), endAt: null, note: null }],
    });
    expect(items[0]).toMatchObject({ title: 'Kebiasaan A', locked: true, kind: 'habit' });
  });

  it('shalat dan sesi aplikasi ikut masuk', () => {
    const items = buildTimeline(DAY, {
      ...empty,
      prayers: [{ id: 'p1', prayer: 'subuh', at: atTime(DAY, '04.18'), place: 'masjid', congregation: true, qabliyah: true }],
      sessions: [{ id: 'u1', label: 'YouTube', startAt: atTime(DAY, '13.05'), endAt: atTime(DAY, '13.41'), intent: null, pip: false }],
    });
    expect(items.map((i) => [i.kind, i.title, i.meta])).toEqual([
      ['shalat', 'Subuh', 'Masjid · jamaah · qabliyah'],
      ['app', 'YouTube', '13.05–13.41 · 36 mnt · belum diberi niat'],
    ]);
  });

  it("shalat: ba'diyah dan catatan ikut tampil", () => {
    const items = buildTimeline(DAY, {
      ...empty,
      prayers: [{ id: 'p2', prayer: 'maghrib', at: atTime(DAY, '18.05'), place: 'lain', congregation: false, qabliyah: false, badiyah: true, note: ' di kereta ' }],
    });
    expect(items[0].meta).toBe("Sendiri · ba'diyah · di kereta");
  });

  it('sesi aplikasi yang sama dengan jeda ≤ 3 menit digabung jadi satu', () => {
    const s = (id: string, a: string, b: string, intent: string | null = null) => ({ id, label: 'YouTube', startAt: atTime(DAY, a), endAt: atTime(DAY, b), intent, pip: false });
    const items = buildTimeline(DAY, {
      ...empty,
      sessions: [
        s('u2', '20.12', '20.30', 'hiburan'),
        s('u1', '20.00', '20.10'), // urutan masukan acak
        s('u3', '20.32', '20.40'),
        s('u4', '21.00', '21.05'), // jeda 20 menit: terpisah
      ],
    });
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({ id: 'u1', ids: ['u1', 'u2', 'u3'], time: '20.00', segment: { start: atTime(DAY, '20.00'), end: atTime(DAY, '20.40') } });
    expect(items[0].meta).toBe('20.00–20.40 · 40 mnt · hiburan');
    expect(items[1]).toMatchObject({ id: 'u4', ids: ['u4'] });
  });

  it('sesi beda aplikasi atau beda niat tidak digabung', () => {
    const items = buildTimeline(DAY, {
      ...empty,
      sessions: [
        { id: 'a', label: 'YouTube', startAt: atTime(DAY, '10.00'), endAt: atTime(DAY, '10.10'), intent: 'belajar', pip: false },
        { id: 'b', label: 'YouTube', startAt: atTime(DAY, '10.11'), endAt: atTime(DAY, '10.20'), intent: 'hiburan', pip: false },
        { id: 'c', label: 'Facebook', startAt: atTime(DAY, '10.21'), endAt: atTime(DAY, '10.30'), intent: null, pip: false },
      ],
    });
    expect(items.map((i) => i.id)).toEqual(['a', 'b', 'c']);
  });

  it('celah pemantau tampil sebagai "Tidak tercatat"', () => {
    const items = buildTimeline(DAY, { ...empty, gaps: [{ id: 'g1', startAt: atTime(DAY, '02.05'), endAt: atTime(DAY, '04.57') }] });
    expect(items[0]).toMatchObject({ kind: 'gap', title: 'Tidak tercatat', meta: 'Pemantau tidak berjalan · 02.05–04.57' });
  });

  it('data di luar hari itu diabaikan', () => {
    const items = buildTimeline(DAY, {
      ...empty,
      habits: [habitDhuha],
      habitLogs: [{ id: 'l1', habitId: 'h1', startAt: atTime('2026-12-03', '07.00'), endAt: null, note: null }],
    });
    expect(items).toEqual([]);
  });
});
