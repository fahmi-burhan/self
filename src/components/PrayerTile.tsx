import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { deletePrayer, upsertPrayer, usePrayerLogs, useTodayPrayerTimes } from '@/db/prayer';
import type { PrayerLog } from '@/db/schema';
import { addDays, atTime, dayKey, hm, shortDay } from '@/lib/days';
import { currentPrayer, PRAYER_LABEL, prayerPlaceLabel, PRAYERS, resolvePrayerAt, type DayTimes, type Prayer } from '@/lib/prayer';
import { useColors } from '@/theme';

import { Button, Chip, ChipRow, Sheet, Text, TimeField, Tile, useToast } from './ui';

type Place = 'masjid' | 'lain';

export function placeLabel(log: Pick<PrayerLog, 'place' | 'congregation'>) {
  return prayerPlaceLabel(log);
}

/** Sheet catat/ubah satu shalat (jam, tempat, jamaah, qabliyah, ba'diyah) untuk hari mana pun. */
function PrayerSheet({ prayer, day, times, log, onClose }: { prayer: Prayer | null; day: string; times: DayTimes; log?: PrayerLog; onClose: () => void }) {
  const toast = useToast();
  const [time, setTime] = useState(hm(Date.now()));
  const [place, setPlace] = useState<Place | null>(null);
  const [congregation, setCongregation] = useState<boolean | null>(null);
  const [qabliyah, setQabliyah] = useState(false);
  const [badiyah, setBadiyah] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!prayer) return;
    const now = Date.now();
    // Catatan baru: jam sekarang bila jam itu memang jatuh di hari/shalat ini (termasuk Isya lewat
    // tengah malam), selain itu 10 menit setelah waktu masuk (mengisi mundur).
    const nowFits = Math.abs(resolvePrayerAt(prayer, atTime(day, hm(now)), times) - now) < 60_000 && now >= times[prayer];
    const fallback = nowFits ? now : Math.min(times[prayer] + 10 * 60_000, now);
    setTime(hm(log?.at ?? fallback));
    setPlace(log?.place ?? null);
    setCongregation(log?.congregation ?? null);
    setQabliyah(log?.qabliyah ?? false);
    setBadiyah(log?.badiyah ?? false);
    setError(null);
  }, [prayer, log, times, day]);

  if (!prayer) return null;

  const save = () => {
    const at = resolvePrayerAt(prayer, atTime(day, time), times);
    if (at < times[prayer] - 60_000) return setError(`Jam sebelum waktu ${PRAYER_LABEL[prayer]} masuk (${hm(times[prayer])}).`);
    if (at > Date.now()) return setError('Jam itu belum terjadi.');
    upsertPrayer({ day, prayer, at, place, congregation, qabliyah, badiyah });
    toast(`${PRAYER_LABEL[prayer]} ${time} tersimpan.`);
    onClose();
  };

  const isToday = day === dayKey();
  return (
    <Sheet visible onClose={onClose} title={`${PRAYER_LABEL[prayer]}${isToday ? '' : ` · ${shortDay(day, dayKey()).toLowerCase()}`} · masuk ${hm(times[prayer])}`}>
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
      {prayer === 'isya' ? <Text variant="small">Jam setelah tengah malam (mis. 00.30) dicatat sebagai dini hari berikutnya.</Text> : null}
      <View className="gap-1">
        <Text variant="small" weight="semibold" tone="ink">
          Tempat
        </Text>
        <ChipRow>
          <Chip label="Masjid" selected={place === 'masjid'} onPress={() => setPlace(place === 'masjid' ? null : 'masjid')} />
          <Chip label="Bukan masjid" selected={place === 'lain'} onPress={() => setPlace(place === 'lain' ? null : 'lain')} />
        </ChipRow>
      </View>
      <View className="gap-1">
        <Text variant="small" weight="semibold" tone="ink">
          Cara
        </Text>
        <ChipRow>
          <Chip label="Berjamaah" selected={congregation === true} onPress={() => setCongregation(congregation === true ? null : true)} />
          <Chip label="Sendiri" selected={congregation === false} onPress={() => setCongregation(congregation === false ? null : false)} />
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

/**
 * Ubin shalat lima waktu untuk satu hari (bawaan: hari ini). Ketuk waktu yang sudah masuk untuk
 * mencatat atau mengubah. Di Beranda, Isya semalam yang belum dicatat ditawarkan sampai Subuh.
 */
export function PrayerTile({ day: dayProp }: { day?: string }) {
  const c = useColors();
  const today = dayKey();
  const day = dayProp ?? today;
  const isToday = day === today;
  const yesterday = addDays(today, -1);
  const times = useTodayPrayerTimes(day);
  const logs = usePrayerLogs(day);
  const yTimes = useTodayPrayerTimes(yesterday);
  const yLogs = usePrayerLogs(yesterday);
  const [open, setOpen] = useState<{ prayer: Prayer; day: string } | null>(null);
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

  const cur = isToday ? currentPrayer(times, now) : null;
  const curLogged = cur ? logs.some((l) => l.prayer === cur) : true;
  const next = isToday ? PRAYERS.find((p) => times[p] > now) : undefined;
  const headline = cur && !curLogged ? cur : next;
  // Sebelum Subuh hari ini, Isya semalam masih bisa dicatat dari Beranda.
  const lateIsya = isToday && !dayProp && yTimes && now < times.subuh && now >= yTimes.isya && !yLogs.some((l) => l.prayer === 'isya');

  const sheetTimes = open?.day === yesterday ? yTimes : times;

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
      {lateIsya ? (
        <Pressable
          onPress={() => setOpen({ prayer: 'isya', day: yesterday })}
          accessibilityRole="button"
          android_ripple={{ color: c.line }}
          className="min-h-[48px] flex-row items-center justify-between overflow-hidden rounded-xl border border-dawn-bar bg-dawn-soft px-3">
          <Text weight="semibold" tone="dawn">
            Isya semalam belum dicatat
          </Text>
          <Text weight="bold" size={13} tone="dawn">
            Catat
          </Text>
        </Pressable>
      ) : null}
      <View className="flex-row gap-1.5">
        {PRAYERS.map((p) => {
          const log = logs.find((l) => l.prayer === p);
          const passed = times[p] <= now;
          const due = p === cur && !log;
          const state = log ? placeLabel(log) : passed ? (isToday ? 'belum dicatat' : 'tidak tercatat') : 'nanti';
          return (
            <Pressable
              key={p}
              onPress={() => (passed ? setOpen({ prayer: p, day }) : undefined)}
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
      <Text variant="small">
        {isToday ? 'Biasanya dicatat dari notifikasi. Ketuk waktu yang sudah masuk untuk mencatat manual.' : 'Ketuk untuk mencatat atau mengubah.'}
      </Text>
      {open && sheetTimes ? (
        <PrayerSheet
          prayer={open.prayer}
          day={open.day}
          times={sheetTimes}
          log={(open.day === yesterday && open.day !== day ? yLogs : logs).find((l) => l.prayer === open.prayer)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </Tile>
  );
}
