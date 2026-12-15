/**
 * Lokasi & tempat (PRD §5.12): logika murni tanpa database, supaya bisa dites.
 *
 * Titik lokasi datang dari pemantau Kotlin: pembaruan berkala (tiap 5 menit, hanya bila pindah ≥ 100 m),
 * titik pasif dari aplikasi lain, dan satu titik saat layar dinyalakan. Karena ada filter jarak,
 * diam lama di satu tempat biasanya hanya menghasilkan satu titik: persinggahan dianggap berlanjut
 * sampai titik berikutnya di luar radius (dikurangi perkiraan waktu jalan), kecuali ada celah data.
 */

export type PlaceKind = 'masjid' | 'rumah' | 'kerja' | 'lain';

export type LocPoint = { at: number; lat: number; lng: number; acc: number };
export type Span = { startAt: number; endAt: number };
export type PlaceRef = { id: string; name: string; kind: PlaceKind; lat: number; lng: number; radius: number };

export type Stay = {
  startAt: number;
  endAt: number;
  lat: number;
  lng: number;
  /** jumlah titik pendukung */
  n: number;
};

export type MatchedStay = Stay & { place: PlaceRef | null };

export const PLACE_KINDS: { value: PlaceKind; label: string }[] = [
  { value: 'masjid', label: 'Masjid' },
  { value: 'rumah', label: 'Rumah' },
  { value: 'kerja', label: 'Kerja' },
  { value: 'lain', label: 'Lain' },
];

export const STAY_RADIUS_M = 100;
export const MIN_STAY_MS = 10 * 60_000;
/** Titik dengan akurasi lebih buruk dari ini diabaikan. */
export const MAX_ACCURACY_M = 150;
/** Selang pembaruan berkala di Kotlin: perkiraan waktu antara berangkat dan titik pertama di luar radius. */
export const TRAVEL_GUESS_MS = 5 * 60_000;
/** Radius bawaan tempat yang ditandai. */
export const DEFAULT_PLACE_RADIUS_M = 75;
/** Toleransi tambahan saat mencocokkan persinggahan ke tempat (akurasi Wi-Fi/sel). */
const MATCH_SLACK_M = 25;
/** Persinggahan di tempat yang sama dengan jeda sesingkat ini digabung (lokasi melompat sebentar). */
const MERGE_SAME_PLACE_MS = 10 * 60_000;

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = 6_371_000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

const crossesGap = (from: number, to: number, gaps: Span[]) => gaps.find((g) => g.startAt < to && g.endAt > from);

/**
 * Kelompokkan titik menjadi persinggahan.
 * `until` = sampai kapan data dianggap masih mengalir setelah titik terakhir (biasanya "sekarang"
 * bila pelacakan aktif); persinggahan terakhir diperpanjang sampai di situ.
 */
export function detectStays(points: LocPoint[], gaps: Span[] = [], until?: number): Stay[] {
  const pts = points.filter((p) => p.acc <= MAX_ACCURACY_M).sort((a, b) => a.at - b.at);
  const stays: Stay[] = [];
  let cluster: LocPoint[] = [];
  let center = { lat: 0, lng: 0 };

  const close = (next: LocPoint | null) => {
    if (cluster.length === 0) return;
    const first = cluster[0];
    const last = cluster[cluster.length - 1];
    let end = last.at;
    if (next) {
      const gap = crossesGap(last.at, next.at, gaps);
      end = gap ? Math.max(last.at, gap.startAt) : Math.max(last.at, next.at - TRAVEL_GUESS_MS);
    } else if (until !== undefined && until > last.at) {
      const gap = crossesGap(last.at, until, gaps);
      end = gap ? Math.max(last.at, gap.startAt) : until;
    }
    if (end - first.at >= MIN_STAY_MS) {
      stays.push({ startAt: first.at, endAt: end, lat: center.lat, lng: center.lng, n: cluster.length });
    }
  };

  for (const p of pts) {
    const last = cluster[cluster.length - 1];
    if (last && distanceM(center, p) <= STAY_RADIUS_M && !crossesGap(last.at, p.at, gaps)) {
      cluster.push(p);
      const n = cluster.length;
      center = { lat: center.lat + (p.lat - center.lat) / n, lng: center.lng + (p.lng - center.lng) / n };
    } else {
      close(p);
      cluster = [p];
      center = { lat: p.lat, lng: p.lng };
    }
  }
  close(null);
  return stays;
}

/** Tempat terdekat yang radiusnya mencakup titik ini, atau null. */
export function matchPlace(point: { lat: number; lng: number }, places: PlaceRef[]): PlaceRef | null {
  let best: PlaceRef | null = null;
  let bestD = Infinity;
  for (const pl of places) {
    const d = distanceM(point, pl);
    if (d <= pl.radius + MATCH_SLACK_M && d < bestD) {
      best = pl;
      bestD = d;
    }
  }
  return best;
}

/** Cocokkan persinggahan ke tempat, lalu gabungkan yang berurutan di tempat yang sama. */
export function matchStays(stays: Stay[], places: PlaceRef[]): MatchedStay[] {
  const out: MatchedStay[] = [];
  for (const s of [...stays].sort((a, b) => a.startAt - b.startAt)) {
    const place = matchPlace(s, places);
    const last = out[out.length - 1];
    const same = last && (place ? last.place?.id === place.id : !last.place && distanceM(last, s) <= STAY_RADIUS_M);
    if (last && same && s.startAt - last.endAt <= MERGE_SAME_PLACE_MS) {
      last.endAt = Math.max(last.endAt, s.endAt);
      last.n += s.n;
    } else {
      out.push({ ...s, place });
    }
  }
  return out;
}

export type PlaceSegment =
  | { kind: 'singgah'; startAt: number; endAt: number; stay: MatchedStay }
  | { kind: 'perjalanan'; startAt: number; endAt: number };

/**
 * Susun satu hari: persinggahan (dipotong ke batas hari) dan perjalanan di antaranya.
 * Bagian tanpa data (sebelum titik pertama, celah pemantau) tidak digambar = "lokasi tidak tercatat".
 */
export function daySegments(dayStart: number, dayEnd: number, stays: MatchedStay[], gaps: Span[] = []): PlaceSegment[] {
  const inDay = stays.filter((s) => s.startAt < dayEnd && s.endAt > dayStart).sort((a, b) => a.startAt - b.startAt);
  const out: PlaceSegment[] = [];
  inDay.forEach((s, i) => {
    const prev = inDay[i - 1];
    if (prev) {
      const from = Math.max(prev.endAt, dayStart);
      const to = Math.min(s.startAt, dayEnd);
      if (to > from && !crossesGap(from, to, gaps)) out.push({ kind: 'perjalanan', startAt: from, endAt: to });
    }
    out.push({ kind: 'singgah', startAt: Math.max(s.startAt, dayStart), endAt: Math.min(s.endAt, dayEnd), stay: s });
  });
  return out;
}

export type PlaceTotals = Record<PlaceKind | 'belum' | 'perjalanan', number>;

/** Lama waktu per jenis tempat (ms), dari segmen beberapa hari. */
export function placeTotals(segments: PlaceSegment[]): PlaceTotals {
  const t: PlaceTotals = { masjid: 0, rumah: 0, kerja: 0, lain: 0, belum: 0, perjalanan: 0 };
  for (const s of segments) {
    const ms = s.endAt - s.startAt;
    if (s.kind === 'perjalanan') t.perjalanan += ms;
    else t[s.stay.place?.kind ?? 'belum'] += ms;
  }
  return t;
}

/** Berapa waktu shalat yang jendelanya bertepatan dengan persinggahan di masjid. */
export function mosqueWindows(windows: Span[], stays: MatchedStay[]): number {
  const mosque = stays.filter((s) => s.place?.kind === 'masjid');
  return windows.filter((w) => mosque.some((s) => s.startAt < w.endAt && s.endAt > w.startAt)).length;
}
