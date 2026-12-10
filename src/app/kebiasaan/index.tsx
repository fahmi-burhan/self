import { router } from 'expo-router';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Lock } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Button, IconButton, Screen, Text, Tile } from '@/components/ui';
import { useHabits } from '@/db/data';
import { saveHabitOrder } from '@/db/habits';
import { moveInOrder } from '@/lib/habit';
import { useColors } from '@/theme';

const KIND_LABEL = { baik: 'ingin dijaga', buruk: 'ingin dikurangi', netral: 'netral' } as const;
const FORM_LABEL = { titik: 'sekali ketuk', durasi: 'ada durasi' } as const;

/** Daftar kebiasaan: urutan di sini = urutan tombol "Catat cepat" di Beranda. */
export default function Kebiasaan() {
  const c = useColors();
  const habits = useHabits();
  const ids = habits.map((h) => h.id);

  const move = (id: string, dir: -1 | 1) => saveHabitOrder(moveInOrder(ids, id, dir));

  return (
    <Screen
      title="Kebiasaan"
      subtitle="Urutan di sini = urutan Catat cepat"
      withTabBar={false}
      left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}>
      <Tile wide>
        {habits.length === 0 ? <Text variant="small">Belum ada kebiasaan.</Text> : null}
        {habits.map((h, i) => (
          <View key={h.id} className={`min-h-[60px] flex-row items-center gap-2 ${i > 0 ? 'border-t border-line' : ''}`}>
            <Pressable
              onPress={() => router.push({ pathname: '/kebiasaan/[id]', params: { id: h.id } })}
              accessibilityRole="button"
              accessibilityLabel={`Ubah ${h.name}`}
              android_ripple={{ color: c.line }}
              className="min-h-[56px] flex-1 flex-row items-center gap-2 overflow-hidden py-1.5">
              {h.hidden ? <Lock size={16} color={c.muted} strokeWidth={1.8} /> : null}
              <View className="flex-1">
                <Text weight="semibold" numberOfLines={1}>
                  {h.name}
                </Text>
                <Text variant="small" numberOfLines={1}>
                  {h.hidden ? `tampil sebagai "${h.alias}" · ` : ''}
                  {KIND_LABEL[h.kind]} · {FORM_LABEL[h.form]}
                </Text>
              </View>
              <ChevronRight size={18} color={c.muted} strokeWidth={1.8} />
            </Pressable>
            <ReorderButton icon={ChevronUp} label={`Naikkan ${h.name}`} disabled={i === 0} onPress={() => move(h.id, -1)} />
            <ReorderButton icon={ChevronDown} label={`Turunkan ${h.name}`} disabled={i === habits.length - 1} onPress={() => move(h.id, 1)} />
          </View>
        ))}
      </Tile>
      <Button label="Tambah kebiasaan" onPress={() => router.push({ pathname: '/kebiasaan/[id]', params: { id: 'baru' } })} />
      <Text variant="small">
        Kebiasaan tersamar tampil dengan nama samarannya di Beranda, linimasa, dan notifikasi. Nama aslinya hanya terlihat di layar ini.
      </Text>
    </Screen>
  );
}

function ReorderButton({ icon: Icon, label, disabled, onPress }: { icon: typeof ChevronUp; label: string; disabled: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={{ left: 4, right: 4 }}
      android_ripple={{ color: c.line, borderless: true }}
      className="h-12 w-10 items-center justify-center">
      <Icon size={20} color={disabled ? c.line : c.muted} strokeWidth={1.8} />
    </Pressable>
  );
}
