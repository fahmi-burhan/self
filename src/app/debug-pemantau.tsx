import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, Pressable, View } from 'react-native';

import { Button, IconButton, Screen, Text, Tile } from '@/components/ui';
import { useColors } from '@/theme';

import UsageMonitor, { type MonitorStatus } from '../../modules/usage-monitor';

// Layar debug spike M1 (dipindah dari Beranda di M2). Diganti pemantau penuh di M4.
const THRESHOLD_SEC = 60; // angka uji; aslinya 5 menit

function fmtTime(ms: number) {
  if (!ms) return '—';
  return new Date(ms).toTimeString().slice(0, 8).replace(/:/g, '.');
}

function PermRow({ label, ok, action, onPress }: { label: string; ok: boolean; action: string; onPress: () => void }) {
  const c = useColors();
  return (
    <View className="min-h-[48px] flex-row items-center justify-between border-t border-line pt-2">
      <Text>{label}</Text>
      {ok ? (
        <Text weight="bold" tone="accent">Aktif</Text>
      ) : (
        <Pressable
          onPress={onPress}
          android_ripple={{ color: c.line }}
          className="min-h-[40px] justify-center overflow-hidden rounded-xl border-[1.5px] border-warn px-3.5">
          <Text weight="bold" tone="warn">{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export default function DebugPemantau() {
  const [usage, setUsage] = useState(false);
  const [notif, setNotif] = useState(false);
  const [battery, setBattery] = useState(false);
  const [status, setStatus] = useState<MonitorStatus | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    setUsage(UsageMonitor.hasUsageAccess());
    setBattery(UsageMonitor.isIgnoringBatteryOptimizations());
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      setNotif(await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS));
    } else {
      setNotif(true);
    }
    setStatus(UsageMonitor.getStatus());
    setLog(UsageMonitor.getLog(80));
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 3000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [refresh]);

  const running = status?.running ?? false;

  return (
    <Screen
      title="Debug pemantau"
      subtitle={`YouTube & Facebook · teguran tiap ${THRESHOLD_SEC / 60} menit (uji)`}
      withTabBar={false}
      left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}>
      <Tile wide>
        <Text variant="kicker">Izin</Text>
        <PermRow label="Usage access" ok={usage} action="Buka" onPress={() => UsageMonitor.openUsageAccessSettings()} />
        <PermRow
          label="Notifikasi"
          ok={notif}
          action="Izinkan"
          onPress={async () => {
            await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
            refresh();
          }}
        />
        <PermRow label="Tanpa optimasi baterai" ok={battery} action="Atur" onPress={() => UsageMonitor.openAppSettings()} />
        <Text variant="small">Samsung: Settings → Battery → Background usage limits → Never sleeping apps.</Text>
      </Tile>

      <Tile wide>
        <Text variant="kicker">Pemantau</Text>
        <Text>
          {running ? 'Berjalan' : 'Mati'}
          {status?.currentApp ? ` · ${status.currentApp} sejak ${fmtTime(status.since)}` : ''}
        </Text>
        <Text variant="small">Cek terakhir: {fmtTime(status?.lastTick ?? 0)}</Text>
        <Button
          disabled={!usage}
          label={running ? 'Matikan pemantau' : usage ? 'Nyalakan pemantau' : 'Izinkan Usage access dulu'}
          onPress={() => {
            if (running) UsageMonitor.stop();
            else UsageMonitor.start(THRESHOLD_SEC);
            setTimeout(refresh, 500);
          }}
        />
      </Tile>

      <Tile wide>
        <View className="flex-row items-center justify-between">
          <Text variant="kicker">Log (terbaru di atas)</Text>
          <Pressable onPress={() => { UsageMonitor.clearLog(); refresh(); }} hitSlop={12} accessibilityRole="button">
            <Text weight="bold" tone="accent">Hapus</Text>
          </Pressable>
        </View>
        {log.length === 0 ? (
          <Text variant="small">Belum ada catatan.</Text>
        ) : (
          log.map((line, i) => (
            <Text key={`${i}-${line}`} size={12} style={{ fontFamily: 'monospace' }}>
              {line}
            </Text>
          ))
        )}
      </Tile>
    </Screen>
  );
}
