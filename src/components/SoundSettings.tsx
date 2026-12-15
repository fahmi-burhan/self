import { ChevronRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AppState, Pressable, View } from 'react-native';

import { useColors } from '@/theme';

import UsageMonitor, { type SoundChannel } from '../../modules/usage-monitor';
import { Text, Tile } from './ui';

/**
 * Suara & getar per jenis notifikasi. Bawaan: bunyi notifikasi HP dan getar. Ketuk satu baris untuk
 * membuka pengaturan Android jenis itu, lalu pilih bunyi dari bunyi bawaan HP.
 */
export function SoundSettings() {
  const c = useColors();
  const [channels, setChannels] = useState<SoundChannel[]>(() => UsageMonitor.getSoundChannels());

  // Kembali dari pengaturan Android: baca ulang bunyi dan getar yang dipilih.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setChannels(UsageMonitor.getSoundChannels()));
    return () => sub.remove();
  }, []);

  return (
    <Tile wide>
      <Text variant="kicker">Suara & getar</Text>
      <Text variant="small">Bawaan: bunyi notifikasi HP dan getar. Ketuk untuk memilih bunyi lain dari bunyi bawaan HP.</Text>
      {channels.map((ch) => {
        const detail = ch.enabled ? `${ch.sound} · ${ch.vibrate ? 'getar' : 'tanpa getar'}` : 'dimatikan';
        return (
          <Pressable
            key={ch.id}
            onPress={() => UsageMonitor.openChannelSettings(ch.id)}
            accessibilityRole="button"
            accessibilityLabel={`${ch.name}, ${detail}. Buka pengaturan bunyi`}
            android_ripple={{ color: c.line }}
            className="min-h-[52px] flex-row items-center gap-3 overflow-hidden">
            <View className="flex-1">
              <Text>{ch.name}</Text>
              <Text variant="small">{detail}</Text>
            </View>
            <ChevronRight size={18} color={c.muted} strokeWidth={2} />
          </Pressable>
        );
      })}
    </Tile>
  );
}
