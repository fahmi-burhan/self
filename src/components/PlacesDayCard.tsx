import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { newDraft, PlaceSheet, type PlaceDraft } from '@/components/PlaceSheet';
import { Chip, Text, Tile } from '@/components/ui';
import { readLocationSetup, useDayPlaces, usePlaces } from '@/db/places';
import { dayBounds, formatDuration, hm } from '@/lib/days';
import type { PlaceKind, PlaceSegment } from '@/lib/places';
import { useColors, type Palette } from '@/theme';

type SegKind = PlaceKind | 'belum' | 'perjalanan';

const segColor = (k: SegKind, c: Palette) =>
  ({ masjid: c.accent, rumah: c.ink + 'A6', kerja: c['dawn-bar'], lain: c.muted, belum: c.muted + '59', perjalanan: c.line })[k];

const LEGEND: { k: SegKind; label: string }[] = [
  { k: 'masjid', label: 'Masjid' },
  { k: 'rumah', label: 'Rumah' },
  { k: 'kerja', label: 'Kerja' },
  { k: 'lain', label: 'Lain' },
  { k: 'perjalanan', label: 'Perjalanan' },
];

const kindOf = (s: PlaceSegment): SegKind => (s.kind === 'perjalanan' ? 'perjalanan' : (s.stay.place?.kind ?? 'belum'));

/** Kartu Tempat di Catatan (PRD §5.12): garis tempat 24 jam dan daftar persinggahan hari itu. */
export function PlacesDayCard({ day, isToday }: { day: string; isToday: boolean }) {
  const c = useColors();
  const places = usePlaces();
  const setup = readLocationSetup();
  const { segments } = useDayPlaces(day, places, setup.tracking && isToday);
  const [draft, setDraft] = useState<PlaceDraft | null>(null);
  const [start, end] = dayBounds(day);
  const pct = (t: number) => `${((t - start) / (end - start)) * 100}%` as const;

  if (!setup.enabled && segments.length === 0) return null;

  const stays = segments.filter((s) => s.kind === 'singgah');

  return (
    <Tile wide>
      <View className="flex-row items-center justify-between">
        <Text variant="kicker">Tempat</Text>
        <Chip label="Kelola" onPress={() => router.push('/tempat')} />
      </View>
      <View className="gap-1" accessibilityLabel={`Garis tempat: ${stays.length} persinggahan`}>
        <View className="h-[14px] overflow-hidden rounded-[5px] bg-surface-2">
          {segments.map((s) => (
            <View
              key={`${s.kind}-${s.startAt}`}
              className="absolute bottom-0 top-0"
              style={{ left: pct(s.startAt), width: `${Math.max(((s.endAt - s.startAt) / (end - start)) * 100, 0.6)}%`, backgroundColor: segColor(kindOf(s), c) }}
            />
          ))}
        </View>
        <View className="flex-row flex-wrap gap-x-3 gap-y-1">
          {LEGEND.map((l) => (
            <View key={l.k} className="flex-row items-center gap-1">
              <View className="h-2 w-2 rounded-full" style={{ backgroundColor: segColor(l.k, c) }} />
              <Text size={11} tone="muted">
                {l.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {stays.length === 0 ? (
        <Text variant="small">Lokasi tidak tercatat hari ini.</Text>
      ) : (
        stays.map((s) => {
          if (s.kind !== 'singgah') return null;
          const pl = s.stay.place;
          return (
            <Pressable
              key={s.startAt}
              onPress={() =>
                pl
                  ? setDraft({ id: pl.id, name: pl.name, kind: pl.kind, radius: pl.radius, lat: pl.lat, lng: pl.lng })
                  : setDraft(newDraft({ lat: s.stay.lat, lng: s.stay.lng }))
              }
              accessibilityRole="button"
              accessibilityLabel={`${hm(s.startAt)} sampai ${hm(s.endAt)}, ${pl ? pl.name : 'tempat baru, beri nama'}`}
              android_ripple={{ color: c.line }}
              className="min-h-[48px] flex-row items-center gap-2.5 overflow-hidden py-1">
              <Text weight="bold" size={13} className="w-11 text-right">
                {hm(s.startAt)}
              </Text>
              <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: segColor(kindOf(s), c) }} />
              <View className="flex-1">
                <Text weight="semibold">{pl ? pl.name : 'Tempat baru · beri nama?'}</Text>
                <Text variant="small">
                  sampai {hm(s.endAt)} · {formatDuration(s.endAt - s.startAt)}
                </Text>
              </View>
            </Pressable>
          );
        })
      )}
      <PlaceSheet draft={draft} places={places} onClose={() => setDraft(null)} />
    </Tile>
  );
}
