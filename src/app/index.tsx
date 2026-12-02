import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import UsageMonitor, { type MonitorStatus } from '../../modules/usage-monitor';

// Layar debug sementara untuk spike M1. Diganti kerangka aplikasi asli di M2.
const palette = {
  light: { bg: '#EEF1F5', surface: '#FFFFFF', ink: '#17212C', muted: '#56636F', line: '#D6DDE6', accent: '#3552A0', onAccent: '#FFFFFF', warn: '#8F4413' },
  dark: { bg: '#0C1117', surface: '#151C25', ink: '#E5EAF0', muted: '#A0ACBA', line: '#2E3A48', accent: '#8EA6E6', onAccent: '#0C1117', warn: '#EBA572' },
};

const THRESHOLD_SEC = 60; // angka uji; aslinya 5 menit

function fmtTime(ms: number) {
  if (!ms) return '—';
  const d = new Date(ms);
  return d.toTimeString().slice(0, 8).replace(/:/g, '.');
}

export default function SpikeScreen() {
  const c = palette[useColorScheme() === 'dark' ? 'dark' : 'light'];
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

  const askNotif = async () => {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    refresh();
  };

  const Row = ({ label, ok, action, onPress }: { label: string; ok: boolean; action: string; onPress: () => void }) => (
    <View style={[styles.row, { borderColor: c.line }]}>
      <Text style={[styles.rowLabel, { color: c.ink }]}>{label}</Text>
      {ok ? (
        <Text style={[styles.ok, { color: c.accent }]}>Aktif</Text>
      ) : (
        <Pressable onPress={onPress} style={[styles.smallBtn, { borderColor: c.warn }]} android_ripple={{ color: c.line }}>
          <Text style={{ color: c.warn, fontWeight: '700' }}>{action}</Text>
        </Pressable>
      )}
    </View>
  );

  const running = status?.running ?? false;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.bg }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: c.ink }]}>M1 · Spike pemantau</Text>
        <Text style={[styles.sub, { color: c.muted }]}>
          YouTube dan Facebook. Teguran setelah {THRESHOLD_SEC / 60} menit (angka uji).
        </Text>

        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Text style={[styles.h, { color: c.muted }]}>IZIN</Text>
          <Row label="Usage access" ok={usage} action="Buka" onPress={() => UsageMonitor.openUsageAccessSettings()} />
          <Row label="Notifikasi" ok={notif} action="Izinkan" onPress={askNotif} />
          <Row label="Tanpa optimasi baterai" ok={battery} action="Atur" onPress={() => UsageMonitor.openAppSettings()} />
          <Text style={[styles.note, { color: c.muted }]}>
            Samsung: masukkan self ke Settings → Battery → Background usage limits → Never sleeping apps.
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Text style={[styles.h, { color: c.muted }]}>PEMANTAU</Text>
          <Text style={{ color: c.ink, fontSize: 15 }}>
            {running ? 'Berjalan' : 'Mati'}
            {status?.currentApp ? ` · ${status.currentApp} sejak ${fmtTime(status.since)}` : ''}
          </Text>
          <Text style={{ color: c.muted, fontSize: 13 }}>Cek terakhir: {fmtTime(status?.lastTick ?? 0)}</Text>
          <Pressable
            disabled={!usage}
            onPress={() => {
              if (running) UsageMonitor.stop();
              else UsageMonitor.start(THRESHOLD_SEC);
              setTimeout(refresh, 500);
            }}
            style={[styles.btn, { backgroundColor: usage ? c.accent : c.line }]}
            android_ripple={{ color: c.line }}>
            <Text style={{ color: c.onAccent, fontWeight: '700', fontSize: 15 }}>
              {running ? 'Matikan pemantau' : usage ? 'Nyalakan pemantau' : 'Izinkan Usage access dulu'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
          <View style={styles.logHead}>
            <Text style={[styles.h, { color: c.muted }]}>LOG (TERBARU DI ATAS)</Text>
            <Pressable onPress={() => { UsageMonitor.clearLog(); refresh(); }} hitSlop={12}>
              <Text style={{ color: c.accent, fontWeight: '700' }}>Hapus</Text>
            </Pressable>
          </View>
          {log.length === 0 ? (
            <Text style={{ color: c.muted }}>Belum ada catatan.</Text>
          ) : (
            log.map((line, i) => (
              <Text key={`${i}-${line}`} style={[styles.logLine, { color: c.ink }]}>
                {line}
              </Text>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14 },
  title: { fontSize: 24, fontWeight: '800' },
  sub: { fontSize: 14, marginTop: -8 },
  card: { borderWidth: 1, borderRadius: 18, padding: 14, gap: 10 },
  h: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, borderTopWidth: 1, paddingTop: 8 },
  rowLabel: { fontSize: 15 },
  ok: { fontWeight: '700' },
  smallBtn: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, minHeight: 40, justifyContent: 'center' },
  note: { fontSize: 12 },
  btn: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  logHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logLine: { fontSize: 12, fontFamily: 'monospace' },
});
