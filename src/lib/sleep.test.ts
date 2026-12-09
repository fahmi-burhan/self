import { atTime } from './days';
import { estimateNightSleep, findMorningNaps, offIntervals, type ScreenEvent } from './sleep';

const ev = (day: string, time: string, on: boolean): ScreenEvent => ({ at: atTime(day, time), on });
const D0 = '2026-12-09';
const D1 = '2026-12-10';

describe('offIntervals', () => {
  it('layar mati sampai nyala berikutnya; nyala singkat (< 2 menit) tidak memutus', () => {
    const iv = offIntervals(
      [ev(D0, '22.48', false), ev(D1, '01.10', true), ev(D1, '01.11', false), ev(D1, '03.58', true)],
      atTime(D0, '20.00'),
      atTime(D1, '12.00'),
    );
    expect(iv).toEqual([{ start: atTime(D0, '22.48'), end: atTime(D1, '03.58') }]);
  });

  it('nyala lama memutus menjadi dua rentang', () => {
    const iv = offIntervals(
      [ev(D0, '22.48', false), ev(D1, '01.10', true), ev(D1, '01.20', false), ev(D1, '03.58', true)],
      atTime(D0, '20.00'),
      atTime(D1, '12.00'),
    );
    expect(iv).toHaveLength(2);
  });
});

describe('estimateNightSleep', () => {
  it('layar mati terpanjang antara 20.00 dan 12.00', () => {
    const s = estimateNightSleep(
      [ev(D0, '21.00', false), ev(D0, '21.30', true), ev(D0, '22.48', false), ev(D1, '03.58', true), ev(D1, '05.40', false), ev(D1, '06.30', true)],
      D1,
      atTime(D1, '04.09'),
    );
    expect(s).toEqual({ startAt: atTime(D0, '22.48'), endAt: atTime(D1, '03.58'), kind: 'malam' });
  });

  it('null bila tidak ada rentang ≥ 2 jam (data kosong atau HP dipakai terus)', () => {
    expect(estimateNightSleep([], D1, atTime(D1, '04.09'))).toBeNull();
    expect(estimateNightSleep([ev(D0, '23.00', false), ev(D0, '23.50', true)], D1, atTime(D1, '04.09'))).toBeNull();
  });

  it('mulai tidur setelah Subuh = tidur pagi, bukan tidur malam', () => {
    const s = estimateNightSleep([ev(D1, '04.40', false), ev(D1, '09.30', true)], D1, atTime(D1, '04.09'));
    expect(s?.kind).toBe('pagi');
  });

  it('rentang yang masih berjalan (layar belum menyala) tidak dihitung', () => {
    expect(estimateNightSleep([ev(D0, '22.48', false)], D1, atTime(D1, '04.09'))).toBeNull();
  });
});

describe('findMorningNaps', () => {
  it('layar mati ≥ 30 menit, mulai setelah Subuh dan sebelum 11.00', () => {
    const naps = findMorningNaps(
      [ev(D0, '22.48', false), ev(D1, '03.58', true), ev(D1, '05.35', false), ev(D1, '06.30', true), ev(D1, '07.00', false), ev(D1, '07.20', true), ev(D1, '11.30', false), ev(D1, '12.30', true)],
      D1,
      atTime(D1, '04.09'),
    );
    expect(naps).toEqual([{ startAt: atTime(D1, '05.35'), endAt: atTime(D1, '06.30'), kind: 'pagi' }]);
  });
});
