import { atTime } from './days';
import { computeBaseline, dayTotals, liveSession, observationState, parseMonitorEvents, withLive, OBSERVATION_DAYS } from './monitor';

describe('parseMonitorEvents', () => {
  it('memilah sesi, niat susulan, dan celah', () => {
    const r = parseMonitorEvents([
      JSON.stringify({ type: 'session', pkg: 'com.google.android.youtube', label: 'YouTube', start: 1000, end: 61000, pip: true, intent: 'hiburan' }),
      JSON.stringify({ type: 'session', pkg: 'com.facebook.katana', label: 'Facebook', start: 2000, end: 9000, pip: false }),
      JSON.stringify({ type: 'intent', pkg: 'com.facebook.katana', start: 2000, intent: 'belajar' }),
      JSON.stringify({ type: 'gap', from: 100, to: 900 }),
    ]);
    expect(r.sessions).toEqual([
      { packageName: 'com.google.android.youtube', label: 'YouTube', startAt: 1000, endAt: 61000, pip: true, intent: 'hiburan' },
      { packageName: 'com.facebook.katana', label: 'Facebook', startAt: 2000, endAt: 9000, pip: false, intent: null },
    ]);
    expect(r.intents).toEqual([{ packageName: 'com.facebook.katana', startAt: 2000, intent: 'belajar' }]);
    expect(r.gaps).toEqual([{ startAt: 100, endAt: 900 }]);
    expect(r.invalid).toBe(0);
  });

  it('kejadian shalat: langkah "sudah" (tanpa tempat) dan langkah tempat', () => {
    const r = parseMonitorEvents([
      JSON.stringify({ type: 'prayer', day: '2026-12-10', prayer: 'dzuhur', at: 5000 }),
      JSON.stringify({ type: 'prayer', day: '2026-12-10', prayer: 'dzuhur', at: 5000, place: 'masjid', congregation: true }),
      JSON.stringify({ type: 'prayer', day: '2026-12-10', prayer: 'dhuha', at: 1 }), // bukan shalat wajib
    ]);
    expect(r.prayers).toEqual([
      { day: '2026-12-10', prayer: 'dzuhur', at: 5000, place: null, congregation: null },
      { day: '2026-12-10', prayer: 'dzuhur', at: 5000, place: 'masjid', congregation: true },
    ]);
    expect(r.invalid).toBe(1);
  });

  it('kejadian layar, tidur terkonfirmasi, dan jawaban puasa', () => {
    const r = parseMonitorEvents([
      JSON.stringify({ type: 'screen', at: 100, on: false }),
      JSON.stringify({ type: 'screen', at: 900, on: true }),
      JSON.stringify({ type: 'sleep', start: 100, end: 900, kind: 'malam', source: 'terkonfirmasi' }),
      JSON.stringify({ type: 'fast', day: '2026-12-14', choice: 'niat' }),
      JSON.stringify({ type: 'fast', day: '2026-12-17', choice: 'mungkin' }), // pilihan tidak dikenal
    ]);
    expect(r.screens).toEqual([
      { at: 100, on: false },
      { at: 900, on: true },
    ]);
    expect(r.sleeps).toEqual([{ startAt: 100, endAt: 900, kind: 'malam', source: 'terkonfirmasi' }]);
    expect(r.fasts).toEqual([{ day: '2026-12-14', choice: 'niat' }]);
    expect(r.invalid).toBe(1);
  });

  it('sampel notifikasi bank hanya dari whitelist', () => {
    const r = parseMonitorEvents([
      JSON.stringify({ type: 'notif', pkg: 'id.dana', at: 1000, title: 'Pembayaran', body: 'Rp 25.000' }),
      JSON.stringify({ type: 'notif', pkg: 'com.whatsapp', at: 1000, title: 'x', body: 'y' }), // bukan whitelist
    ]);
    expect(r.notifs).toEqual([{ packageName: 'id.dana', postedAt: 1000, title: 'Pembayaran', body: 'Rp 25.000' }]);
    expect(r.invalid).toBe(1);
  });

  it('baris rusak dilewati dan dihitung, tidak menggagalkan yang lain', () => {
    const r = parseMonitorEvents([
      'bukan json',
      JSON.stringify({ type: 'session', pkg: 'x', label: 'X', start: 5, end: 3 }), // selesai sebelum mulai
      JSON.stringify({ type: 'intent', pkg: 'x', start: 1, intent: 'main-main' }), // niat tidak dikenal
      JSON.stringify({ type: 'gap', from: 1, to: 2 }),
    ]);
    expect(r.invalid).toBe(3);
    expect(r.gaps).toHaveLength(1);
  });
});

describe('dayTotals', () => {
  const DAY = '2026-12-10';
  it('menjumlah per niat dan memotong sesi yang melewati tengah malam', () => {
    const t = dayTotals(DAY, [
      { label: 'YouTube', startAt: atTime('2026-12-09', '23.50'), endAt: atTime(DAY, '00.20'), intent: 'hiburan' }, // 20 mnt masuk hari ini
      { label: 'YouTube', startAt: atTime(DAY, '09.00'), endAt: atTime(DAY, '09.30'), intent: 'belajar' },
      { label: 'Facebook', startAt: atTime(DAY, '13.00'), endAt: atTime(DAY, '13.10'), intent: null },
    ]);
    expect(t.hiburanMin).toBe(20);
    expect(t.belajarMin).toBe(30);
    expect(t.tanpaNiatMin).toBe(10);
    expect(t.tanpaNiatCount).toBe(1);
  });

  it('potongan sesi yang sama dengan jeda ≤ 3 menit dihitung satu sesi', () => {
    const t = dayTotals(DAY, [
      { label: 'YouTube', startAt: atTime(DAY, '20.05'), endAt: atTime(DAY, '20.20'), intent: null },
      { label: 'YouTube', startAt: atTime(DAY, '20.00'), endAt: atTime(DAY, '20.04'), intent: null },
      { label: 'YouTube', startAt: atTime(DAY, '21.00'), endAt: atTime(DAY, '21.10'), intent: null },
    ]);
    expect(t.tanpaNiatMin).toBe(29);
    expect(t.tanpaNiatCount).toBe(2);
  });
});

describe('observationState', () => {
  it('belum dimulai bila tanggal mulai kosong', () => {
    expect(observationState(null, '2026-12-10')).toEqual({ status: 'belum' });
  });
  it('hari ke-n selama 14 hari, lalu selesai', () => {
    expect(observationState('2026-12-10', '2026-12-10')).toEqual({ status: 'berjalan', day: 1, endDay: '2026-12-23' });
    expect(observationState('2026-12-10', '2026-12-23')).toMatchObject({ status: 'berjalan', day: OBSERVATION_DAYS });
    expect(observationState('2026-12-10', '2026-12-24')).toEqual({ status: 'selesai', endDay: '2026-12-23' });
  });
});

describe('computeBaseline', () => {
  it('rata-rata per hari selama 14 hari observasi, per niat dan per aplikasi', () => {
    const start = '2026-12-10';
    const b = computeBaseline(start, [
      { label: 'YouTube', startAt: atTime('2026-12-10', '20.00'), endAt: atTime('2026-12-10', '22.20'), intent: 'hiburan' }, // 140 mnt
      { label: 'Facebook', startAt: atTime('2026-12-11', '20.00'), endAt: atTime('2026-12-11', '20.28'), intent: 'hiburan' }, // 28 mnt
      { label: 'YouTube', startAt: atTime('2026-12-12', '08.00'), endAt: atTime('2026-12-12', '09.10'), intent: 'belajar' }, // 70 mnt
      { label: 'YouTube', startAt: atTime('2026-12-30', '08.00'), endAt: atTime('2026-12-30', '09.00'), intent: 'hiburan' }, // di luar
    ]);
    expect(b).toEqual({
      startDay: '2026-12-10',
      endDay: '2026-12-23',
      days: 14,
      hiburanPerDayMin: 12, // 168 / 14
      belajarPerDayMin: 5, // 70 / 14
      tanpaNiatPerDayMin: 0,
      perApp: { YouTube: 15, Facebook: 2 }, // (140+70)/14, 28/14
    });
  });
});

describe('liveSession', () => {
  const base = {
    enabled: true,
    lastTick: 100_000,
    currentApp: 'YouTube',
    currentPkg: 'com.google.android.youtube',
    currentIntent: null,
    currentPip: false,
    since: 10_000,
    pausedAt: 0,
  } as const;

  it('sesi berjalan berakhir "sekarang" bila tick masih segar', () => {
    expect(liveSession(base, 110_000)).toMatchObject({ live: true, label: 'YouTube', startAt: 10_000, endAt: 110_000 });
  });

  it('sesi jeda berakhir saat jeda dimulai (aplikasi ditutup kurang dari 3 menit)', () => {
    expect(liveSession({ ...base, pausedAt: 80_000, currentIntent: 'hiburan' }, 200_000)).toMatchObject({ endAt: 80_000, intent: 'hiburan' });
  });

  it('tick basi: akhir sesi = tick terakhir, bukan sekarang', () => {
    expect(liveSession(base, 100_000 + 5 * 60_000)?.endAt).toBe(100_000);
  });

  it('tidak ada sesi bila pemantau mati, tidak ada aplikasi, atau terlalu pendek', () => {
    expect(liveSession({ ...base, enabled: false }, 110_000)).toBeNull();
    expect(liveSession({ ...base, currentApp: null, currentPkg: null }, 110_000)).toBeNull();
    expect(liveSession({ ...base, since: 108_000 }, 110_000)).toBeNull();
  });

  it('withLive tidak menggandakan sesi yang sudah tersimpan, dan ikut dihitung di total hari', () => {
    const live = liveSession(base, 110_000)!;
    const saved = [{ label: 'YouTube', startAt: 10_000, endAt: 90_000, intent: null }];
    expect(withLive(saved, live)).toHaveLength(1);
    expect(withLive([], live)).toEqual([live]);
    expect(withLive([], null)).toEqual([]);

    const day = '2026-12-11';
    const start = atTime(day, '13.08');
    const ongoing = liveSession({ ...base, currentIntent: 'hiburan', since: start, lastTick: start + 98 * 60_000 }, start + 98 * 60_000)!;
    expect(dayTotals(day, withLive([], ongoing)).hiburanMin).toBe(98);
  });
});

describe('parseMonitorEvents · lokasi', () => {
  it('titik lokasi valid dibaca, koordinat mustahil dibuang', () => {
    const r = parseMonitorEvents([
      JSON.stringify({ type: 'loc', at: 1000, lat: -6.2, lng: 106.8, acc: 25 }),
      JSON.stringify({ type: 'loc', at: 2000, lat: 120, lng: 106.8, acc: 25 }),
      JSON.stringify({ type: 'loc', at: 3000, lat: -6.2, lng: 106.8 }),
    ]);
    expect(r.locs).toEqual([{ at: 1000, lat: -6.2, lng: 106.8, acc: 25 }]);
    expect(r.invalid).toBe(2);
  });
});
