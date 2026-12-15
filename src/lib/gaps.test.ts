import { dayGaps, gapText, hasGaps } from './gaps';

describe('dayGaps', () => {
  it('shalat yang belum dicatat dan tidur kosong', () => {
    const g = dayGaps(['subuh', 'maghrib', 'isya'], null);
    expect(g).toEqual({ prayers: ['dzuhur', 'ashar'], sleep: 'kosong' });
    expect(gapText(g)).toBe('Dzuhur, Ashar · tidur malam');
    expect(hasGaps(g)).toBe(true);
  });

  it('tidur perkiraan dianggap belum dikonfirmasi', () => {
    const g = dayGaps(['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'], { source: 'estimasi' });
    expect(gapText(g)).toBe('tidur (perkiraan belum dikonfirmasi)');
  });

  it('lengkap = tidak ada yang diingatkan', () => {
    const g = dayGaps(['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'], { source: 'manual' });
    expect(hasGaps(g)).toBe(false);
    expect(gapText(g)).toBe('');
  });

  it('semua shalat kosong diringkas', () => {
    expect(gapText(dayGaps([], { source: 'terkonfirmasi' }))).toBe('kelima shalat');
  });
});
