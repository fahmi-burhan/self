import { router } from 'expo-router';
import { Activity, ChevronLeft, ChevronRight, Fingerprint } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { IconButton, Screen, Text, Tile } from '@/components/ui';
import { useColors } from '@/theme';

function Row({ icon: Icon, label, value, onPress }: { icon: typeof Activity; label: string; value?: string; onPress?: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={{ color: c.line }}
      className="min-h-[52px] flex-row items-center gap-3 overflow-hidden">
      <Icon size={20} color={c.muted} strokeWidth={1.8} />
      <Text className="flex-1">{label}</Text>
      {value ? <Text variant="small">{value}</Text> : null}
      {onPress ? <ChevronRight size={18} color={c.muted} strokeWidth={1.8} /> : null}
    </Pressable>
  );
}

export default function Aturan() {
  return (
    <Screen
      title="Aturan"
      subtitle="Privasi, pemantau, izin"
      withTabBar={false}
      left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}>
      <Tile wide>
        <Text variant="kicker">Privasi</Text>
        <Row icon={Fingerprint} label="Kunci sidik jari" value="Aktif" />
        <Text variant="small">Pengaturan ini bisa diubah setelah penyimpanan dibuat (M3).</Text>
      </Tile>
      <Tile wide>
        <Text variant="kicker">Pengembangan</Text>
        <View>
          <Row icon={Activity} label="Debug pemantau (spike M1)" onPress={() => router.push('/debug-pemantau')} />
        </View>
      </Tile>
    </Screen>
  );
}
