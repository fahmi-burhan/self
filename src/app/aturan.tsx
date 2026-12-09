import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import { Activity, ChevronLeft, ChevronRight, Fingerprint } from 'lucide-react-native';
import { Pressable, Switch, View } from 'react-native';

import { IconButton, Screen, Text, Tile, useToast } from '@/components/ui';
import { setSetting, useSetting } from '@/db/data';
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
  const c = useColors();
  const toast = useToast();
  const lockEnabled = useSetting('lockEnabled', true);

  const toggleLock = async (next: boolean) => {
    if (!next) {
      // Mematikan kunci harus membuktikan pemilik dulu.
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Matikan kunci self', cancelLabel: 'Batal' });
      if (!r.success) return;
    }
    setSetting('lockEnabled', next);
    toast(next ? 'Kunci sidik jari aktif.' : 'Kunci sidik jari dimatikan.');
  };

  return (
    <Screen
      title="Aturan"
      subtitle="Privasi, pemantau, izin"
      withTabBar={false}
      left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}>
      <Tile wide>
        <Text variant="kicker">Privasi</Text>
        <View className="min-h-[52px] flex-row items-center gap-3">
          <Fingerprint size={20} color={c.muted} strokeWidth={1.8} />
          <View className="flex-1">
            <Text>Kunci sidik jari</Text>
            <Text variant="small">Saat dibuka dan setelah 1 menit di latar belakang</Text>
          </View>
          <Switch
            value={lockEnabled}
            onValueChange={toggleLock}
            accessibilityLabel="Kunci sidik jari"
            trackColor={{ false: c.line, true: c.accent }}
            thumbColor={c.surface}
          />
        </View>
      </Tile>
      <Tile wide>
        <Text variant="kicker">Pengembangan</Text>
        <Row icon={Activity} label="Debug pemantau (spike M1)" onPress={() => router.push('/debug-pemantau')} />
      </Tile>
    </Screen>
  );
}
