import { daySegments, detectStays, distanceM, matchPlace, matchStays, mosqueWindows, placeTotals, type LocPoint, type PlaceRef } from './places';

const MIN = 60_000;
const T0 = Date.UTC(2026, 11, 15, 0, 0); // 00.00 UTC, cukup sebagai jam acuan
const at = (h: number, m = 0) => T0 + (h * 60 + m) * MIN;

// Rute sintetis: 0,001° lintang ≈ 111 m.
const RUMAH = { lat: -6.2, lng: 106.8 };
const MASJID = { lat: -6.203, lng: 106.8 }; // ±333 m dari rumah
const KANTOR = { lat: -6.25, lng: 106.85 }; // beberapa km

const p = (h: number, m: number, pos: { lat: number; lng: number }, acc = 20): LocPoint => ({ at: at(h, m), ...pos, acc });

const places: PlaceRef[] = [
  { id: 'r', name: 'Rumah', kind: 'rumah', ...RUMAH, radius: 75 },
  { id: 'm', name: 'Masjid', kind: 'masjid', ...MASJID, radius: 75 },
  { id: 'k', name: 'Kantor', kind: 'kerja', ...KANTOR, radius: 100 },
];

describe('distanceM', () => {
  it('0,001° lintang ≈ 111 m', () => {
    expect(distanceM({ lat: 0, lng: 0 }, { lat: 0.001, lng: 0 })).toBeCloseTo(111, 0);
  });
});

describe('detectStays', () => {
  it('satu titik lalu diam: persinggahan berlanjut sampai titik berikutnya dikurangi waktu jalan', () => {
    const stays = detectStays([p(4, 30, RUMAH), p(7, 40, KANTOR)]);
    expect(stays).toHaveLength(1);
    expect(stays[0].startAt).toBe(at(4, 30));
    expect(stays[0].endAt).toBe(at(7, 35));
  });

  it('persinggahan terakhir diperpanjang sampai "until"', () => {
    const stays = detectStays([p(4, 30, RUMAH), p(7, 40, KANTOR)], [], at(12));
    expect(stays.map((s) => [s.startAt, s.endAt])).toEqual([
      [at(4, 30), at(7, 35)],
      [at(7, 40), at(12)],
    ]);
  });

  it('titik di perjalanan yang singkat bukan persinggahan', () => {
    const jalan = { lat: -6.22, lng: 106.82 };
    const stays = detectStays([p(7, 0, RUMAH), p(7, 10, jalan), p(7, 14, KANTOR)], [], at(9));
    expect(stays.map((s) => s.startAt)).toEqual([at(7, 14)]);
  });

  it('akurasi buruk diabaikan', () => {
    const stays = detectStays([p(7, 0, RUMAH), p(8, 0, KANTOR, 900)], [], at(9));
    expect(stays).toHaveLength(1);
    expect(stays[0].endAt).toBe(at(9));
  });

  it('celah data memotong persinggahan (tidak diperpanjang melewati celah)', () => {
    const gaps = [{ startAt: at(10), endAt: at(14) }];
    const stays = detectStays([p(8, 0, KANTOR), p(15, 0, RUMAH)], gaps, at(16));
    expect(stays.map((s) => [s.startAt, s.endAt])).toEqual([
      [at(8), at(10)],
      [at(15), at(16)],
    ]);
  });

  it('titik yang bergeser sedikit tetap satu persinggahan', () => {
    const geser = { lat: RUMAH.lat + 0.0004, lng: RUMAH.lng }; // ±44 m
    const stays = detectStays([p(20, 0, RUMAH), p(21, 0, geser), p(22, 0, RUMAH)], [], at(23));
    expect(stays).toHaveLength(1);
    expect(stays[0].n).toBe(3);
  });
});

describe('matchPlace & matchStays', () => {
  it('cocok ke tempat dalam radius, tidak cocok di luar', () => {
    expect(matchPlace(MASJID, places)?.id).toBe('m');
    expect(matchPlace({ lat: -6.21, lng: 106.8 }, places)).toBeNull();
  });

  it('persinggahan berurutan di tempat yang sama digabung', () => {
    const stays = matchStays(
      [
        { startAt: at(8), endAt: at(10), ...KANTOR, n: 1 },
        { startAt: at(10, 5), endAt: at(12), ...KANTOR, n: 2 },
      ],
      places,
    );
    expect(stays).toHaveLength(1);
    expect(stays[0].endAt).toBe(at(12));
    expect(stays[0].place?.name).toBe('Kantor');
  });
});

describe('daySegments, placeTotals, mosqueWindows', () => {
  const points = [p(0, 0, RUMAH), p(4, 20, MASJID), p(5, 0, RUMAH), p(7, 40, KANTOR), p(17, 30, RUMAH)];
  const stays = matchStays(detectStays(points, [], at(23, 59)), places);
  const segs = daySegments(at(0), at(24), stays);

  it('persinggahan dan perjalanan di antaranya', () => {
    expect(segs.map((s) => (s.kind === 'singgah' ? s.stay.place?.name : 'jalan'))).toEqual([
      'Rumah',
      'jalan',
      'Masjid',
      'jalan',
      'Rumah',
      'jalan',
      'Kantor',
      'jalan',
      'Rumah',
    ]);
  });

  it('total per jenis tempat', () => {
    const t = placeTotals(segs);
    expect(t.masjid).toBe(35 * MIN); // 04.20–04.55
    expect(t.kerja).toBe((17 * 60 + 25 - (7 * 60 + 40)) * MIN);
    expect(t.perjalanan).toBe(4 * 5 * MIN);
  });

  it('jendela shalat yang bertepatan dengan masjid', () => {
    const subuh = { startAt: at(4, 15), endAt: at(5, 15) };
    const dzuhur = { startAt: at(11, 50), endAt: at(12, 50) };
    expect(mosqueWindows([subuh, dzuhur], stays)).toBe(1);
  });

  it('celah data tidak digambar sebagai perjalanan', () => {
    const gaps = [{ startAt: at(10), endAt: at(14) }];
    const st = matchStays(detectStays([p(8, 0, KANTOR), p(15, 0, RUMAH)], gaps, at(16)), places);
    expect(daySegments(at(0), at(24), st, gaps).map((s) => s.kind)).toEqual(['singgah', 'singgah']);
  });
});
