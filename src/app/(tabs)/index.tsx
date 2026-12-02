import { router } from 'expo-router';
import { Lock, Plus, Settings } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, ChipRow, IconButton, Screen, Sheet, Text, Tile, TileRow, useToast } from '@/components/ui';
import { useColors } from '@/theme';

// M2: Beranda berisi data contoh agar tampilan bisa dinilai. Data asli tersambung di M3–M5.
const PRAYERS = [
  { name: 'Subuh', time: '04.05', state: 'Masjid · jamaah', done: true },
  { name: 'Dzuhur', time: '11.42', state: 'Jamaah', done: true },
  { name: 'Ashar', time: '15.07', state: 'belum dicatat', due: true },
  { name: 'Maghrib', time: '17.54', state: 'nanti' },
  { name: 'Isya', time: '19.07', state: 'nanti' },
];
const HABITS = ['Dhuha', 'Tahajjud', 'Tilawah', 'Baca kitab', 'Tidur pagi'];

function Dot({ color }: { color: string }) {
  return <View className="h-2 w-2 rounded-[3px]" style={{ backgroundColor: color }} />;
}

export default function Beranda() {
  const c = useColors();
  const toast = useToast();
  const [sheet, setSheet] = useState<string | null>(null);

  return (
    <Screen
      title="Rabu, 2 Desember"
      subtitle="±21 Jumadil Akhir 1448 H · data contoh"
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
          {HABITS.map((h) => (
            <Chip key={h} label={h} onPress={() => setSheet(h)} />
          ))}
          <Chip label="Kebiasaan A" icon={Lock} onPress={() => setSheet('Kebiasaan A')} />
          <Chip label="Lainnya" icon={Plus} onPress={() => setSheet('Lainnya')} />
        </ChipRow>
        <Text variant="small">Bisa diisi mundur, termasuk untuk kemarin.</Text>
      </Tile>

      <Sheet visible={sheet !== null} onClose={() => setSheet(null)} title={`Catat: ${sheet ?? ''}`}>
        <Text variant="small">Contoh bottom sheet. Penyimpanan ke database dibuat di M3.</Text>
        <ChipRow>
          <Chip label="Hari ini" selected />
          <Chip label="Kemarin" />
        </ChipRow>
        <Button
          label="Simpan"
          onPress={() => {
            toast(`${sheet} dicatat (contoh)`);
            setSheet(null);
          }}
        />
      </Sheet>
    </Screen>
  );
}
