import { router } from 'expo-router';
import { Lock, Plus, Settings } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { LogHabitSheet } from '@/components/LogHabitSheet';
import { Chip, ChipRow, IconButton, Screen, Text, Tile, TileRow } from '@/components/ui';
import { useHabits } from '@/db/data';
import { dayKey, formatDay } from '@/lib/days';
import { useColors } from '@/theme';

// Ubin shalat, hiburan, tidur, jurnal, dan tanpa niat masih data contoh; tersambung di M4–M7.
// Catat cepat sudah menyimpan ke database (M3).
const PRAYERS = [
  { name: 'Subuh', time: '04.05', state: 'Masjid · jamaah', done: true },
  { name: 'Dzuhur', time: '11.42', state: 'Jamaah', done: true },
  { name: 'Ashar', time: '15.07', state: 'belum dicatat', due: true },
  { name: 'Maghrib', time: '17.54', state: 'nanti' },
  { name: 'Isya', time: '19.07', state: 'nanti' },
];

function Dot({ color }: { color: string }) {
  return <View className="h-2 w-2 rounded-[3px]" style={{ backgroundColor: color }} />;
}

export default function Beranda() {
  const c = useColors();
  const habits = useHabits();
  const [sheet, setSheet] = useState<{ habitId: string | null } | null>(null);
  const today = dayKey();

  return (
    <Screen
      title={formatDay(today, today).split(' · ')[1]}
      subtitle="Ubin selain Catat cepat masih data contoh"
      right={<IconButton icon={Settings} label="Aturan" onPress={() => router.push('/aturan')} />}>
      <Tile wide tone="soft">
        <Text variant="kicker">Niat pekan ini</Text>
        <Text weight="semibold" size={16}>Tidak membuka Facebook setelah Isya.</Text>
      </Tile>

      <Tile wide>
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5">
            <Dot color={c.accent} />
            <Text variant="kicker">Shalat</Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <Text weight="bold">Ashar</Text>
            <Text variant="small">15.07</Text>
            <View className="rounded-full bg-dawn-soft px-2 py-0.5">
              <Text weight="bold" size={12} tone="dawn">sudah masuk</Text>
            </View>
          </View>
        </View>
        <View className="flex-row gap-1.5">
          {PRAYERS.map((p) => (
            <View
              key={p.name}
              accessibilityLabel={`${p.name} ${p.time}, ${p.state}`}
              className={`min-h-[76px] flex-1 items-center justify-center rounded-xl border px-0.5 ${
                p.done ? 'border-transparent bg-accent-soft' : p.due ? 'border-dawn-bar bg-dawn-soft' : 'border-line bg-surface-2'
              }`}>
              <Text weight="bold" size={12}>{p.name}</Text>
              <Text size={12} tone="muted">{p.time}</Text>
              <Text
                className="text-center"
                weight="semibold"
                size={11}
                tone={p.done ? 'accent' : p.due ? 'dawn' : 'muted'}>
                {p.state}
              </Text>
            </View>
          ))}
        </View>
      </Tile>

      <TileRow>
        <Tile>
          <View className="flex-row items-center gap-1.5">
            <Dot color={c['dawn-bar']} />
            <Text variant="kicker">Hiburan</Text>
          </View>
          <Text variant="big">
            29<Text variant="small"> mnt</Text>
          </Text>
          <Text variant="small">belajar 22 mnt</Text>
        </Tile>
        <Tile>
          <View className="flex-row items-center gap-1.5">
            <Dot color={c.ink} />
            <Text variant="kicker">Tidur</Text>
          </View>
          <Text variant="big">
            5<Text variant="small">j </Text>10<Text variant="small">m</Text>
          </Text>
          <Text variant="small">22.48 – 03.58</Text>
        </Tile>
      </TileRow>

      <TileRow>
        <Tile onPress={() => router.navigate('/catatan')} accessibilityLabel="Buka jurnal">
          <View className="flex-row items-center gap-1.5">
            <Dot color={c.accent + '73'} />
            <Text variant="kicker">Jurnal</Text>
          </View>
          <Text weight="semibold">Belum ditulis</Text>
          <Text variant="small">pengingat ba'da Isya</Text>
        </Tile>
        <Tile>
          <View className="flex-row items-center gap-1.5">
            <Dot color={c.muted} />
            <Text variant="kicker">Tanpa niat</Text>
          </View>
          <Text variant="big">
            2<Text variant="small"> sesi</Text>
          </Text>
          <Text variant="small">45 mnt belum diberi niat</Text>
        </Tile>
      </TileRow>

      <Tile wide>
        <Text variant="kicker">Catat cepat</Text>
        <ChipRow>
          {habits.map((h) => (
            <Chip
              key={h.id}
              label={h.hidden ? (h.alias ?? 'Tersamar') : h.name}
              icon={h.hidden ? Lock : undefined}
              onPress={() => setSheet({ habitId: h.id })}
            />
          ))}
          <Chip label="Pilih" icon={Plus} onPress={() => setSheet({ habitId: null })} />
        </ChipRow>
        <Text variant="small">Bisa diisi mundur, termasuk untuk kemarin.</Text>
      </Tile>

      <LogHabitSheet visible={sheet !== null} onClose={() => setSheet(null)} habits={habits} habitId={sheet?.habitId} />
    </Screen>
  );
}
