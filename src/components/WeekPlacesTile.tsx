import { useMemo } from 'react';
import { View } from 'react-native';

import { Text, Tile } from '@/components/ui';
import { useSetting } from '@/db/data';
import { usePlaces, weekPlaceSummary } from '@/db/places';
import type { SavedPlace } from '@/db/prayer';
import { addDays, formatDuration } from '@/lib/days';
import { PRAYERS, prayerTimes } from '@/lib/prayer';

const ROWS = [
  { k: 'rumah', label: 'Rumah' },
  { k: 'masjid', label: 'Masjid' },
  { k: 'kerja', label: 'Kerja' },
  { k: 'lain', label: 'Tempat lain' },
  { k: 'belum', label: 'Belum dinamai' },
  { k: 'perjalanan', label: 'Perjalanan' },
] as const;

/** Muhasabah pekanan → Tempat (PRD §5.12). Angka netral, tanpa penilaian. */
export function WeekPlacesTile({ start, prayersAtMosque }: { start: string; prayersAtMosque: number }) {
  const places = usePlaces();
  const prayerPlace = useSetting<SavedPlace | null>('prayerPlace', null);
  const correction = useSetting('prayerCorrection', 0);
  const end = addDays(start, 6);

  const summary = useMemo(() => {
    const windows = prayerPlace
      ? Array.from({ length: 7 }, (_, i) => addDays(start, i)).flatMap((d) => {
          const t = prayerTimes(prayerPlace, d, correction);
          return PRAYERS.map((p) => ({ startAt: t[p], endAt: t[p] + 60 * 60_000 }));
        })
      : [];
    return weekPlaceSummary(start, end, places, windows);
  }, [start, end, places, prayerPlace, correction]);

  if (!summary.hasData) return null;

  return (
    <Tile wide>
      <Text variant="kicker">Tempat</Text>
      {ROWS.filter((r) => summary.totals[r.k] > 0).map((r) => (
        <View key={r.k} className="min-h-[32px] flex-row items-center justify-between">
          <Text>{r.label}</Text>
          <Text weight="semibold">{formatDuration(summary.totals[r.k])}</Text>
        </View>
      ))}
      <Text variant="small">
        Shalat di masjid: {prayersAtMosque} dicatat · {summary.mosque} waktu shalat terdeteksi lokasi di masjid.
      </Text>
    </Tile>
  );
}
