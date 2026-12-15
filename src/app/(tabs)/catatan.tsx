import { ChevronLeft, ChevronRight, Lock, Plus } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { DayStrip, KindDot } from '@/components/DayStrip';
import { LogHabitSheet } from '@/components/LogHabitSheet';
import { PlacesDayCard } from '@/components/PlacesDayCard';
import { PrayerTile } from '@/components/PrayerTile';
import { SleepTile } from '@/components/SleepTile';
import { JournalCard } from '@/components/JournalCard';
import { Button, Chip, IconButton, Screen, Sheet, Text, Tile, useToast } from '@/components/ui';
import { useLiveSession } from '@/components/MonitorSync';
import { deleteTimelineItem, useDayData } from '@/db/data';
import { withLive } from '@/lib/monitor';
import { addDays, dayKey, formatDay } from '@/lib/days';
import { PRAYERS, type Prayer } from '@/lib/prayer';
import { buildTimeline, type TimelineItem } from '@/lib/timeline';
import { useColors } from '@/theme';

export default function Catatan() {
  const c = useColors();
  const toast = useToast();
  const today = dayKey();
  const [day, setDay] = useState(today);
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<TimelineItem | null>(null);

  // Dibuka dari notifikasi (self://catatan?day=…&prayer=…&t=…) atau ubin "Kemarin belum tercatat".
  const params = useLocalSearchParams<{ day?: string; prayer?: string; t?: string }>();
  const [openPrayer, setOpenPrayer] = useState<{ prayer: Prayer; key: string } | undefined>();
  useEffect(() => {
    if (!params.day || !/^\d{4}-\d{2}-\d{2}$/.test(params.day) || params.day > today) return;
    setDay(params.day);
    const prayer = PRAYERS.find((p) => p === params.prayer);
    setOpenPrayer(prayer ? { prayer, key: `${params.day}-${prayer}-${params.t ?? ''}` } : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.day, params.prayer, params.t]);

  const data = useDayData(day);
  const live = useLiveSession();
  const isToday = day === today;
  const items = buildTimeline(day, { ...data, sessions: withLive(data.sessions, isToday ? live : null) });

  return (
    <Screen title="Catatan" subtitle={formatDay(day, today)}>
      <View className="flex-row items-center gap-2">
        <IconButton icon={ChevronLeft} label="Hari sebelumnya" onPress={() => setDay(addDays(day, -1))} />
        <View className="flex-1 items-center">
          {isToday ? (
            <Text variant="small">Geser ke hari sebelumnya untuk mengisi mundur</Text>
          ) : (
            <Chip label="Kembali ke hari ini" onPress={() => setDay(today)} />
          )}
        </View>
        {isToday ? (
          <View className="h-12 w-12" />
        ) : (
          <IconButton icon={ChevronRight} label="Hari berikutnya" onPress={() => setDay(addDays(day, 1))} />
        )}
      </View>

      <PrayerTile day={day} openPrayer={openPrayer?.key.startsWith(day) ? openPrayer : undefined} />
      <SleepTile day={day} wide />
      <JournalCard day={day} />

      <Tile wide>
        <Text variant="kicker">Garis hari</Text>
        <DayStrip day={day} items={items} now={isToday ? Date.now() : undefined} />
      </Tile>

      <PlacesDayCard day={day} isToday={isToday} />

      <Tile wide>
        <View className="flex-row items-center justify-between">
          <Text variant="kicker">Linimasa</Text>
          <Chip label="Tambah" icon={Plus} onPress={() => setAdding(true)} />
        </View>
        {items.length === 0 ? (
          <Text variant="small">Tidak tercatat. Ketuk Tambah untuk mengisi.</Text>
        ) : (
          items.map((it) => (
            <Pressable
              key={`${it.source}-${it.id}`}
              onPress={() => setPicked(it)}
              accessibilityRole="button"
              accessibilityLabel={`${it.time} ${it.title}, ${it.meta}`}
              android_ripple={{ color: c.line }}
              className="min-h-[52px] flex-row items-start gap-2.5 overflow-hidden py-1.5">
              <Text weight="bold" size={13} className="w-11 text-right">
                {it.time}
              </Text>
              <View className="pt-1.5">
                <KindDot kind={it.kind} />
              </View>
              <View className="flex-1">
                <View className="flex-row items-center gap-1">
                  {it.locked ? <Lock size={13} color={c.muted} strokeWidth={2} /> : null}
                  <Text weight="semibold">{it.title}</Text>
                </View>
                <Text variant="small">{it.meta}</Text>
              </View>
            </Pressable>
          ))
        )}
      </Tile>


      <LogHabitSheet visible={adding} onClose={() => setAdding(false)} habits={data.habits.filter((h) => !h.deletedAt)} day={day} />

      <Sheet visible={picked !== null} onClose={() => setPicked(null)} title={picked ? `${picked.time} · ${picked.title}` : ''}>
        <Text variant="small">{picked?.meta}</Text>
        {picked?.live ? (
          <Text variant="small">Sesi ini masih berjalan. Tersimpan setelah aplikasinya ditutup lebih dari 3 menit.</Text>
        ) : (
          <Button
            label="Hapus catatan ini"
            kind="ghost"
            onPress={() => {
              if (!picked) return;
              deleteTimelineItem(picked);
              toast(`${picked.title} ${picked.time} dihapus.`);
              setPicked(null);
            }}
          />
        )}
        <Button label="Tutup" onPress={() => setPicked(null)} />
      </Sheet>
    </Screen>
  );
}
