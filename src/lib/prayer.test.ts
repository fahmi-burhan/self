import { atTime, hm } from './days';
import { buildPrayerSchedule, currentPrayer, prayerTimes } from './prayer';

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
