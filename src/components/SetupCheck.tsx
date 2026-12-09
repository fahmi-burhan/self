import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, Pressable, View } from 'react-native';

import { useSetting } from '@/db/data';
import type { SavedPlace } from '@/db/prayer';
import { useColors } from '@/theme';

import UsageMonitor from '../../modules/usage-monitor';
import { Text } from './ui';

/**
 * Daftar periksa perangkat (PRD §5.11): menyebut yang belum beres dan mengarahkan ke Aturan.
 * Usage access ditangani banner pemantau; di sini sisanya.
 */
export function SetupCheck() {
  const c = useColors();
  const place = useSetting<SavedPlace | null>('prayerPlace', null);
  const neverSleeping = useSetting('neverSleepingConfirmed', false);
  const [perm, setPerm] = useState({ notif: true, battery: true });

  useEffect(() => {
    const check = async () => {
      const notif = Platform.OS === 'android' && Platform.Version >= 33 ? await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS) : true;
      setPerm({ notif, battery: UsageMonitor.isIgnoringBatteryOptimizations() });
    };
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);

  const missing = [
    !perm.notif && 'izin notifikasi',
    !place && 'lokasi shalat',
    !perm.battery && 'optimasi baterai',
    !neverSleeping && 'Never sleeping apps',
  ].filter(Boolean) as string[];

  if (missing.length === 0) return null;

  return (
    <Pressable
      onPress={() => router.push('/aturan')}
      accessibilityRole="button"
      android_ripple={{ color: c.line }}
      className="gap-1 overflow-hidden rounded-[14px] border border-line bg-surface px-3 py-2.5">
      <Text weight="bold">Lengkapi pengaturan</Text>
      <Text variant="small">
        Belum beres: {missing.join(', ')}. Tanpa ini sebagian catatan bisa bolong. Ketuk untuk membuka Aturan.
      </Text>
      <View />
    </Pressable>
  );
}
