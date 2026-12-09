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
