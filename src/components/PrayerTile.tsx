import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { deletePrayer, upsertPrayer, usePrayerLogs, useTodayPrayerTimes } from '@/db/prayer';
import type { PrayerLog } from '@/db/schema';
import { atTime, dayKey, hm } from '@/lib/days';
import { currentPrayer, PRAYER_LABEL, PRAYERS, type DayTimes, type Prayer } from '@/lib/prayer';
import { useColors } from '@/theme';

import { Button, Chip, ChipRow, Sheet, Text, TimeField, Tile, useToast } from './ui';

const PLACES = [
  { id: 'mj', label: 'Masjid · jamaah', place: 'masjid', congregation: true },
  { id: 'j', label: 'Jamaah', place: 'lain', congregation: true },
  { id: 's', label: 'Sendiri', place: 'lain', congregation: false },
] as const;

type PlaceId = (typeof PLACES)[number]['id'];

const placeIdOf = (log?: Pick<PrayerLog, 'place' | 'congregation'>): PlaceId | null => {
  if (!log || log.place === null || log.congregation === null) return null;
  if (log.place === 'masjid') return 'mj';
  return log.congregation ? 'j' : 's';
};

export function placeLabel(log: Pick<PrayerLog, 'place' | 'congregation'>) {
  const id = placeIdOf(log);
  return id ? PLACES.find((p) => p.id === id)!.label : 'tempat belum diisi';
}

/** Sheet catat/ubah satu shalat (jam, tempat, qabliyah, ba'diyah). */
function PrayerSheet({ prayer, day, times, log, onClose }: { prayer: Prayer | null; day: string; times: DayTimes; log?: PrayerLog; onClose: () => void }) {
  const toast = useToast();
  const [time, setTime] = useState(hm(Date.now()));
  const [placeId, setPlaceId] = useState<PlaceId | null>(null);
  const [qabliyah, setQabliyah] = useState(false);
  const [badiyah, setBadiyah] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!prayer) return;
    setTime(hm(log?.at ?? Date.now()));
    setPlaceId(placeIdOf(log));
    setQabliyah(log?.qabliyah ?? false);
    setBadiyah(log?.badiyah ?? false);
    setError(null);
  }, [prayer, log, times]);

  if (!prayer) return null;

  const save = () => {
    const at = atTime(day, time);
    if (at < times[prayer] - 60_000) return setError(`Jam sebelum waktu ${PRAYER_LABEL[prayer]} masuk (${hm(times[prayer])}).`);
    if (at > Date.now()) return setError('Jam itu belum terjadi.');
    const p = PLACES.find((x) => x.id === placeId);
    upsertPrayer({ day, prayer, at, place: p?.place ?? null, congregation: p?.congregation ?? null, qabliyah, badiyah });
    toast(`${PRAYER_LABEL[prayer]} ${time} tersimpan.`);
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} title={`${PRAYER_LABEL[prayer]} · masuk ${hm(times[prayer])}`}>
      <View className="flex-row">
        <TimeField
          label="Jam shalat"
          value={time}
          onChange={(v) => {
            setTime(v);
            setError(null);
          }}
        />
      </View>
      <View className="gap-1">
        <Text variant="small" weight="semibold" tone="ink">
          Tempat dan cara
        </Text>
        <ChipRow>
          {PLACES.map((p) => (
            <Chip key={p.id} label={p.label} selected={placeId === p.id} onPress={() => setPlaceId(p.id)} />
          ))}
        </ChipRow>
      </View>
      <ChipRow>
        <Chip label="Qabliyah" selected={qabliyah} onPress={() => setQabliyah(!qabliyah)} />
        <Chip label="Ba'diyah" selected={badiyah} onPress={() => setBadiyah(!badiyah)} />
      </ChipRow>
      {error ? (
        <Text tone="warn" weight="semibold" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label="Simpan" onPress={save} />
      {log ? (
        <Button
          label="Hapus catatan ini"
          kind="ghost"
          onPress={() => {
            deletePrayer(log.id);
            toast(`Catatan ${PRAYER_LABEL[prayer]} dihapus.`);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

/** Ubin shalat di Beranda: lima waktu hari ini, status dari catatan. Ketuk untuk mencatat manual. */
export function PrayerTile() {
  const c = useColors();
  const today = dayKey();
  const times = useTodayPrayerTimes(today);
  const logs = usePrayerLogs(today);
  const [open, setOpen] = useState<Prayer | null>(null);
  const now = Date.now();

  const kicker = (
    <View className="flex-row items-center gap-1.5">
      <View className="h-2 w-2 rounded-[3px]" style={{ backgroundColor: c.accent }} />
      <Text variant="kicker">Shalat</Text>
    </View>
  );

  if (!times) {
    return (
      <Tile wide>
        {kicker}
        <Text>Jadwal shalat butuh lokasi kasar (cukup sekali, tidak dikirim ke mana pun).</Text>
        <Button label="Atur lokasi di Aturan" onPress={() => router.push('/aturan')} />
      </Tile>
    );
  }

  const cur = currentPrayer(times, now);
  const curLogged = cur ? logs.some((l) => l.prayer === cur) : true;
  const next = PRAYERS.find((p) => times[p] > now);
  const headline = cur && !curLogged ? cur : next;

  return (
    <Tile wide>
      <View className="flex-row items-center justify-between">
        {kicker}
        {headline ? (
          <View className="flex-row items-center gap-1.5">
            <Text weight="bold">{PRAYER_LABEL[headline]}</Text>
            <Text variant="small">{hm(times[headline])}</Text>
            {headline === cur ? (
              <View className="rounded-full bg-dawn-soft px-2 py-0.5">
                <Text weight="bold" size={12} tone="dawn">
                  sudah masuk
                </Text>
              </View>
            ) : (
              <Text variant="small">berikutnya</Text>
            )}
          </View>
        ) : null}
      </View>
      <View className="flex-row gap-1.5">
        {PRAYERS.map((p) => {
          const log = logs.find((l) => l.prayer === p);
          const passed = times[p] <= now;
          const due = p === cur && !log;
          const state = log ? placeLabel(log) : passed ? 'belum dicatat' : 'nanti';
          return (
            <Pressable
              key={p}
              onPress={() => (passed ? setOpen(p) : undefined)}
              disabled={!passed}
              accessibilityRole="button"
              accessibilityLabel={`${PRAYER_LABEL[p]} ${hm(times[p])}, ${state}`}
              android_ripple={{ color: c.line }}
              className={`min-h-[76px] flex-1 items-center justify-center overflow-hidden rounded-xl border px-0.5 ${
                log ? 'border-transparent bg-accent-soft' : due ? 'border-dawn-bar bg-dawn-soft' : 'border-line bg-surface-2'
              }`}>
              <Text weight="bold" size={12}>
                {PRAYER_LABEL[p]}
              </Text>
              <Text size={12} tone="muted">
                {hm(log?.at ?? times[p])}
              </Text>
              <Text className="text-center" weight="semibold" size={11} tone={log ? 'accent' : due ? 'dawn' : 'muted'}>
                {state}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text variant="small">Biasanya dicatat dari notifikasi. Ketuk waktu yang sudah masuk untuk mencatat manual.</Text>
      <PrayerSheet prayer={open} day={today} times={times} log={logs.find((l) => l.prayer === open)} onClose={() => setOpen(null)} />
    </Tile>
  );
}
