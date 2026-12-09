import { atTime } from './days';
import { averageClock, prayerGrid, subuhHeatmap, weekDays, weekStart } from './week';

describe('pekan Senin–Ahad', () => {
  it('weekStart = Senin pekan itu', () => {
    expect(weekStart('2026-12-09')).toBe('2026-12-07'); // Rabu
    expect(weekStart('2026-12-07')).toBe('2026-12-07'); // Senin
    expect(weekStart('2026-12-13')).toBe('2026-12-07'); // Ahad
    expect(weekStart('2026-12-14')).toBe('2026-12-14');
  });
  it('weekDays = tujuh hari', () => {
    expect(weekDays('2026-12-07')).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  });
});

describe('prayerGrid', () => {
  it('5 shalat × 7 hari dengan status; hari yang belum tiba = nanti', () => {
    const grid = prayerGrid('2026-12-07', '2026-12-09', [
      { day: '2026-12-07', prayer: 'subuh', place: 'masjid', congregation: true },
      { day: '2026-12-08', prayer: 'subuh', place: 'lain', congregation: true },
      { day: '2026-12-09', prayer: 'subuh', place: 'lain', congregation: false },
      { day: '2026-12-09', prayer: 'dzuhur', place: null, congregation: null },
    ]);
    expect(grid.subuh.slice(0, 4)).toEqual(['mj', 'j', 's', 'nanti']);
    expect(grid.dzuhur[2]).toBe('?');
    expect(grid.ashar[0]).toBe('x');
    expect(grid.counts).toEqual({ mj: 1, j: 1, s: 1, '?': 1, x: 11 });
  });
});

describe('averageClock', () => {
  it('rata-rata jam melewati tengah malam (23.30 dan 00.30 → 00.00)', () => {
    expect(averageClock([atTime('2026-12-08', '23.30'), atTime('2026-12-10', '00.30')])).toBe('00.00');
  });
  it('rata-rata jam pagi', () => {
    expect(averageClock([atTime('2026-12-08', '03.50'), atTime('2026-12-09', '04.10')])).toBe('04.00');
  });
  it('kosong → null', () => {
    expect(averageClock([])).toBeNull();
  });
});

describe('subuhHeatmap', () => {
  it('12 pekan × 7 hari, kolom terakhir = pekan berjalan', () => {
    const cells = subuhHeatmap('2026-12-09', [{ day: '2026-12-08', prayer: 'subuh', place: 'masjid', congregation: true }]);
    expect(cells).toHaveLength(84);
    const idx = cells.findIndex((c) => c.day === '2026-12-08');
    expect(cells[idx].status).toBe('mj');
    expect(cells[cells.length - 1]).toMatchObject({ day: '2026-12-13', status: 'nanti' });
  });
});
