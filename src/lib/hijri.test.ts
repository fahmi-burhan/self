import { formatHijri, isAyyamulBidh, toHijri, upcomingFastingDays } from './hijri';

// Acuan: kalender Umm al-Qura (Intl islamic-umalqura). Rumus tabular boleh selisih ±1 hari;
// selisih dengan ketetapan Kemenag diatasi lewat koreksi pengguna.
const REF: [string, number, number, number][] = [
  ['2026-02-18', 1447, 9, 1], // 1 Ramadhan 1447
  ['2026-03-20', 1447, 10, 1], // 1 Syawal 1447
  ['2026-06-16', 1448, 1, 1], // 1 Muharram 1448
  ['2026-12-09', 1448, 6, 29],
  ['2026-12-10', 1448, 7, 1],
  ['2027-01-01', 1448, 7, 23],
];

/** Nomor hari (Julian Day) dari tanggal Hijriah tabular, untuk mengukur selisih hari secara eksak. */
const serial = (y: number, m: number, d: number) => d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + 1948439;

describe('toHijri (tabular)', () => {
  it.each(REF)('%s ≈ %i/%i/%i (±1 hari)', (day, y, m, d) => {
    const h = toHijri(day);
    expect(Math.abs(serial(h.year, h.month, h.day) - serial(y, m, d))).toBeLessThanOrEqual(1);
  });

  it('koreksi menggeser satu hari', () => {
    const a = toHijri('2026-12-09');
    const b = toHijri('2026-12-09', 1);
    expect(serial(b.year, b.month, b.day) - serial(a.year, a.month, a.day)).toBe(1);
  });
});

describe('formatHijri', () => {
  it('nama bulan Indonesia', () => {
    expect(formatHijri({ year: 1448, month: 6, day: 29 })).toBe('29 Jumadil Akhir 1448 H');
    expect(formatHijri({ year: 1447, month: 9, day: 1 })).toBe('1 Ramadhan 1447 H');
  });
});

describe('puasa sunnah', () => {
  it('Ayyamul Bidh = tanggal 13, 14, 15', () => {
    expect(isAyyamulBidh({ year: 1448, month: 7, day: 13 })).toBe(true);
    expect(isAyyamulBidh({ year: 1448, month: 7, day: 16 })).toBe(false);
  });

  it('Senin, Kamis, dan Ayyamul Bidh dalam rentang, tanpa Ramadhan dan hari terlarang', () => {
    const days = upcomingFastingDays('2026-12-14', 7); // Senin 14 Des s.d. Ahad 20 Des
    expect(days.map((d) => [d.day, d.reason])).toEqual(
      expect.arrayContaining([
        ['2026-12-14', 'Senin'],
        ['2026-12-17', 'Kamis'],
      ]),
    );
    for (const d of days) expect(d.hijri.month).not.toBe(9);
  });

  it('tidak ada pengingat di bulan Ramadhan atau hari raya', () => {
    const days = upcomingFastingDays('2026-02-18', 40);
    for (const d of days) {
      expect(d.hijri.month).not.toBe(9);
      expect(d.hijri.month === 10 && d.hijri.day === 1).toBe(false);
    }
  });
});
