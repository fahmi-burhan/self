import { addDays, atTime, dayBounds, dayKey, formatDay, hm, parseHm, shortDay } from './days';

describe('hari lokal', () => {
  it('dayKey memakai tanggal lokal, bukan UTC', () => {
    // 2 Des 2026 00.30 WIB = 1 Des 17.30 UTC
    expect(dayKey(new Date(2026, 11, 2, 0, 30).getTime())).toBe('2026-12-02');
  });

  it('dayBounds = tengah malam sampai tengah malam berikutnya', () => {
    const [start, end] = dayBounds('2026-12-02');
    expect(new Date(start)).toEqual(new Date(2026, 11, 2, 0, 0));
    expect(new Date(end)).toEqual(new Date(2026, 11, 3, 0, 0));
  });

  it('addDays melewati batas bulan dan tahun', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('atTime menggabungkan hari dan jam', () => {
    expect(new Date(atTime('2026-12-01', '04.18'))).toEqual(new Date(2026, 11, 1, 4, 18));
  });

  it('hm dan parseHm saling balik', () => {
    const t = new Date(2026, 11, 2, 7, 5).getTime();
    expect(hm(t)).toBe('07.05');
    expect(parseHm('07.05')).toEqual({ h: 7, m: 5 });
    expect(parseHm('7:5')).toEqual({ h: 7, m: 5 });
    expect(parseHm('25.00')).toBeNull();
  });

  it('shortDay untuk chip', () => {
    const today = '2026-12-09';
    expect(shortDay('2026-12-09', today)).toBe('Hari ini');
    expect(shortDay('2026-12-08', today)).toBe('Kemarin');
    expect(shortDay('2026-12-07', today)).toBe('Sen 7 Des');
  });

  it('formatDay dalam bahasa Indonesia, dengan sebutan relatif', () => {
    const today = '2026-12-09';
    expect(formatDay('2026-12-09', today)).toBe('Hari ini · Rabu, 9 Desember');
    expect(formatDay('2026-12-08', today)).toBe('Kemarin · Selasa, 8 Desember');
    expect(formatDay('2026-12-01', today)).toBe('Selasa, 1 Desember');
    expect(formatDay('2025-12-01', today)).toBe('Senin, 1 Desember 2025');
  });
});
