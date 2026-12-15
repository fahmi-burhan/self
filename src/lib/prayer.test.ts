import { atTime, hm } from './days';
import { buildPrayerSchedule, currentPrayer, hasBadiyah, prayerPlaceLabel, prayerTimeError, prayerTimes, resolvePrayerAt } from './prayer';

// Acuan: jadwal Kemenag Bimas Islam untuk KOTA JAKARTA (lewat api.myquran.com, id 1301).
const JAKARTA = { lat: -6.1667, lng: 106.8167 };
const REF = {
  '2026-12-10': { subuh: '04.09', terbit: '05.28', dzuhur: '11.49', ashar: '15.15', maghrib: '18.03', isya: '19.18' },
  '2026-06-15': { subuh: '04.39', terbit: '05.57', dzuhur: '11.57', ashar: '15.18', maghrib: '17.49', isya: '19.04' },
};

const minutesOf = (s: string) => {
  const [h, m] = s.split('.').map(Number);
  return h * 60 + m;
};

describe('prayerTimes (Kemenag 20°/18° + ihtiyat)', () => {
  it.each(Object.entries(REF))('%s: selisih dengan jadwal Kemenag Jakarta ≤ 2 menit', (day, ref) => {
    const t = prayerTimes(JAKARTA, day);
    for (const [name, expected] of Object.entries(ref)) {
      const got = hm(t[name as keyof typeof t]);
      expect(Math.abs(minutesOf(got) - minutesOf(expected))).toBeLessThanOrEqual(2);
    }
  });

  it('koreksi menit menggeser semua waktu shalat', () => {
    const a = prayerTimes(JAKARTA, '2026-12-10');
    const b = prayerTimes(JAKARTA, '2026-12-10', 3);
    expect(b.dzuhur - a.dzuhur).toBe(3 * 60_000);
    expect(b.isya - a.isya).toBe(3 * 60_000);
  });
});

describe('currentPrayer', () => {
  const t = prayerTimes(JAKARTA, '2026-12-10');
  it('null sebelum Subuh', () => {
    expect(currentPrayer(t, atTime('2026-12-10', '03.00'))).toBeNull();
  });
  it('waktu yang sudah masuk paling akhir', () => {
    expect(currentPrayer(t, atTime('2026-12-10', '15.20'))).toBe('ashar');
    expect(currentPrayer(t, atTime('2026-12-10', '23.00'))).toBe('isya');
  });
});

describe('buildPrayerSchedule', () => {
  it('jadwal N hari ke depan, urut, mulai dari hari yang diminta', () => {
    const s = buildPrayerSchedule(JAKARTA, '2026-12-10', 2);
    expect(s).toHaveLength(10);
    expect(s[0]).toMatchObject({ day: '2026-12-10', prayer: 'subuh' });
    expect(s[9]).toMatchObject({ day: '2026-12-11', prayer: 'isya' });
    for (let i = 1; i < s.length; i++) expect(s[i].at).toBeGreaterThan(s[i - 1].at);
  });
});

describe('prayerPlaceLabel', () => {
  it('tempat dan jamaah terpisah, boleh sebagian', () => {
    expect(prayerPlaceLabel({ place: 'masjid', congregation: true })).toBe('Masjid · jamaah');
    expect(prayerPlaceLabel({ place: 'masjid', congregation: false })).toBe('Masjid · sendiri');
    expect(prayerPlaceLabel({ place: 'masjid', congregation: null })).toBe('Masjid');
    expect(prayerPlaceLabel({ place: 'lain', congregation: true })).toBe('Jamaah');
    expect(prayerPlaceLabel({ place: 'lain', congregation: false })).toBe('Sendiri');
    expect(prayerPlaceLabel({ place: 'lain', congregation: null })).toBe('Bukan masjid');
    expect(prayerPlaceLabel({ place: null, congregation: null })).toBe('tempat belum diisi');
  });
});

describe('resolvePrayerAt', () => {
  const times = prayerTimes(JAKARTA, '2026-12-10');
  it('Isya setelah tengah malam dibaca sebagai dini hari esoknya', () => {
    expect(resolvePrayerAt('isya', atTime('2026-12-10', '00.30'), times)).toBe(atTime('2026-12-11', '00.30'));
    expect(resolvePrayerAt('isya', atTime('2026-12-10', '20.00'), times)).toBe(atTime('2026-12-10', '20.00'));
  });
  it('Isya jamak taqdim (sore, sebelum Isya masuk) tetap hari itu', () => {
    expect(resolvePrayerAt('isya', atTime('2026-12-10', '18.20'), times)).toBe(atTime('2026-12-10', '18.20'));
  });
  it('shalat lain tidak digeser', () => {
    expect(resolvePrayerAt('subuh', atTime('2026-12-10', '04.30'), times)).toBe(atTime('2026-12-10', '04.30'));
  });
});

describe('hasBadiyah', () => {
  it("tidak ada ba'diyah untuk Subuh dan Ashar", () => {
    expect(['subuh', 'dzuhur', 'ashar', 'maghrib', 'isya'].filter((p) => hasBadiyah(p as 'subuh'))).toEqual(['dzuhur', 'maghrib', 'isya']);
  });
});

describe('prayerTimeError', () => {
  const times = prayerTimes(JAKARTA, '2026-12-10');
  const now = atTime('2026-12-10', '21.00');
  it('sebelum waktunya ditolak tanpa catatan, boleh dengan alasan (jamak)', () => {
    const at = atTime('2026-12-10', '12.10');
    expect(prayerTimeError('ashar', at, times, '', now)).toMatch(/^Jam sebelum waktu Ashar masuk/);
    expect(prayerTimeError('ashar', at, times, '  ', now)).not.toBeNull();
    expect(prayerTimeError('ashar', at, times, 'jamak taqdim, safar', now)).toBeNull();
  });
  it('jam yang belum terjadi tetap ditolak walau ada catatan', () => {
    expect(prayerTimeError('isya', atTime('2026-12-10', '22.00'), times, 'jamak', now)).toBe('Jam itu belum terjadi.');
  });
  it('dalam waktunya boleh tanpa catatan', () => {
    expect(prayerTimeError('ashar', atTime('2026-12-10', '15.30'), times, '', now)).toBeNull();
  });
});
