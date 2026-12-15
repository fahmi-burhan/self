import { router } from 'expo-router';
import { View } from 'react-native';

import { setSetting, useSetting } from '@/db/data';
import { usePrayerLogs, useTodayPrayerTimes } from '@/db/prayer';
import { useLastNight } from '@/db/sleep';
import { addDays, dayKey } from '@/lib/days';
import { dayGaps, gapText, hasGaps } from '@/lib/gaps';

import { Button, Text, Tile } from './ui';

/**
 * "Kemarin belum tercatat": shalat maktubah dan tidur malam kemarin yang kosong. Muncul setelah
 * Subuh (sebelumnya Isya semalam sudah ditawarkan di ubin shalat). Pemaaf: bisa dibiarkan.
 */
export function GapTile() {
  const today = dayKey();
  const yesterday = addDays(today, -1);
  const logs = usePrayerLogs(yesterday);
  const night = useLastNight(yesterday);
  const times = useTodayPrayerTimes(today);
  const ack = useSetting<string | null>('gapAck', null);

  const gaps = dayGaps(
    logs.map((l) => l.prayer),
    night,
  );
  if (ack === yesterday || !hasGaps(gaps) || (times && Date.now() < times.subuh)) return null;

  return (
    <Tile wide>
      <Text variant="kicker">Kemarin belum tercatat</Text>
      <Text weight="semibold">{gapText(gaps)}</Text>
      <Text variant="small">Isi kalau ingat. Kalau tidak, biarkan; hari itu tetap tampil apa adanya.</Text>
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button label="Isi" onPress={() => router.navigate({ pathname: '/catatan', params: { day: yesterday, t: String(Date.now()) } })} />
        </View>
        <View className="flex-1">
          <Button label="Biarkan" kind="ghost" onPress={() => setSetting('gapAck', yesterday)} />
        </View>
      </View>
    </Tile>
  );
}
