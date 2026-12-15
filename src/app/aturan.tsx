import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import { Activity, ChevronLeft, ChevronRight, Fingerprint, ListChecks, MapPin, Minus, Newspaper, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, Pressable, Switch, View } from 'react-native';

import { useMonitorStatus } from '@/components/MonitorSync';
import { SoundSettings } from '@/components/SoundSettings';
import { Button, Chip, ChipRow, IconButton, Screen, Sheet, Text, Tile, useToast } from '@/components/ui';
import { exportBackup, importBackup } from '@/db/backup';
import { setSetting, updateAppRule, useAppRules, useHabits, useSetting } from '@/db/data';
import { pushMonitorConfig, startMonitor, stopMonitor } from '@/db/monitor';
import { pushPrayerSchedule, refreshPlace, type SavedPlace } from '@/db/prayer';
import { formatDuration } from '@/lib/days';
import { GAP_REMINDER_AT, pushDailyReminders } from '@/db/journal';
import { pushReminders } from '@/db/sleep';
import { formatHijri, toHijri } from '@/lib/hijri';
import { dayKey, hm, shortDay } from '@/lib/days';
import { observationState } from '@/lib/monitor';
import { useColors } from '@/theme';

import UsageMonitor from '../../modules/usage-monitor';

const MODES = [
  { id: 'niat', label: 'Tanya niat' },
  { id: 'hiburan', label: 'Hiburan' },
  { id: 'catat', label: 'Catat saja' },
] as const;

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

function PermRow({ label, ok, action, onPress }: { label: string; ok: boolean; action: string; onPress: () => void }) {
  const c = useColors();
  return (
    <View className="min-h-[52px] flex-row items-center justify-between gap-3">
      <Text className="flex-1">{label}</Text>
      {ok ? (
        <Text weight="bold" tone="accent">
          Aktif
        </Text>
      ) : (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          android_ripple={{ color: c.line }}
          className="min-h-[40px] justify-center overflow-hidden rounded-xl border-[1.5px] border-warn px-3.5">
          <Text weight="bold" tone="warn">
            {action}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/** Izin notifikasi dan optimasi baterai, dicek ulang saat aplikasi kembali ke depan. */
function usePermissions() {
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
  return perm;
}

export default function Aturan() {
  const c = useColors();
  const toast = useToast();
  const lockEnabled = useSetting('lockEnabled', true);
  const monitorEnabled = useSetting('monitorEnabled', false);
  const observationStart = useSetting<string | null>('observationStart', null);
  const rules = useAppRules();
  const status = useMonitorStatus();
  const perm = usePermissions();
  const today = dayKey();
  const obs = observationState(observationStart, today);
  const place = useSetting<SavedPlace | null>('prayerPlace', null);
  const prayerNotif = useSetting('prayerNotif', true);
  const correction = useSetting('prayerCorrection', 0);
  const [locating, setLocating] = useState(false);
  // dibaca ulang tiap render (murah; berubah setelah kembali dari layar Lokasi & tempat)
  const locationOn = UsageMonitor.getLocationStatus().enabled;
  const newsOn = UsageMonitor.getNewsConfig().enabled;
  const hijriCorrection = useSetting('hijriCorrection', 0);
  const fastReminder = useSetting('fastReminder', true);
  const journalReminder = useSetting('journalReminder', true);
  const muhasabahReminder = useSetting('muhasabahReminder', true);
  const gapReminder = useSetting('gapReminder', true);
  const habitCount = useHabits().length;
  const lastBackupAt = useSetting<number | null>('lastBackupAt', null);
  const backupReminder = useSetting('backupReminder', true);
  const neverSleeping = useSetting('neverSleepingConfirmed', false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [restoreConfirm, setRestoreConfirm] = useState(false);

  const doExport = async () => {
    setBackupBusy(true);
    try {
      const size = await exportBackup();
      toast(`Backup dibuat (${Math.max(1, Math.round(size / 1024))} KB). Pilih tempat menyimpannya.`);
    } catch {
      toast('Backup gagal dibuat.');
    } finally {
      setBackupBusy(false);
    }
  };

  const doRestore = async () => {
    setRestoreConfirm(false);
    setBackupBusy(true);
    try {
      const r = await importBackup();
      if (r.ok) {
        pushMonitorConfig();
        pushPrayerSchedule();
        pushReminders();
        pushDailyReminders();
        toast(`Backup dipulihkan (${r.rows} baris).`);
      } else if (r.reason !== 'dibatalkan') {
        toast(r.reason);
      }
    } catch {
      toast('Pemulihan gagal; data tidak berubah.');
    } finally {
      setBackupBusy(false);
    }
  };

  const changeDaily = (key: 'journalReminder' | 'muhasabahReminder' | 'backupReminder' | 'gapReminder', value: boolean) => {
    setSetting(key, value);
    pushDailyReminders();
  };
  const changeCalendar = (key: 'hijriCorrection' | 'fastReminder', value: unknown) => {
    setSetting(key, value);
    pushReminders();
  };

  const updatePlace = async () => {
    setLocating(true);
    const r = await refreshPlace(true);
    setLocating(false);
    toast(
      { tersimpan: 'Lokasi tersimpan; jadwal shalat diperbarui.', sama: 'Lokasi tidak berubah.', 'tanpa-izin': 'Izin lokasi belum diberikan.', gagal: 'Lokasi belum bisa diambil. Coba di luar ruangan.' }[r],
    );
  };

  const changePrayer = (key: 'prayerNotif' | 'prayerCorrection', value: unknown) => {
    setSetting(key, value);
    pushPrayerSchedule();
  };

  const toggleLock = async (next: boolean) => {
    if (!next) {
      const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Matikan kunci self', cancelLabel: 'Batal' });
      if (!r.success) return;
    }
    setSetting('lockEnabled', next);
    toast(next ? 'Kunci sidik jari aktif.' : 'Kunci sidik jari dimatikan.');
  };

  const toggleMonitor = (next: boolean) => {
    if (next && !status.usageAccess) {
      toast('Izinkan Usage access dulu.');
      return;
    }
    if (next) startMonitor();
    else stopMonitor();
    toast(next ? 'Pemantau menyala.' : 'Pemantau dimatikan.');
  };

  const changeRule = (id: string, patch: Parameters<typeof updateAppRule>[1]) => {
    updateAppRule(id, patch);
    pushMonitorConfig();
  };

  return (
    <Screen
      title="Aturan"
      subtitle="Pemantau, privasi, izin"
      withTabBar={false}
      left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}>
      <Tile wide>
        <Text variant="kicker">Pemantau</Text>
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Pantau aplikasi</Text>
            <Text variant="small">
              {!monitorEnabled
                ? 'Mati'
                : obs.status === 'berjalan'
                  ? `Mode observasi hari ${obs.day} dari 14 · teguran aktif setelah ${shortDay(obs.endDay, today)}`
                  : status.running
                    ? 'Berjalan · teguran aktif'
                    : 'Tidak berjalan'}
            </Text>
          </View>
          <Switch
            value={monitorEnabled}
            onValueChange={toggleMonitor}
            accessibilityLabel="Pantau aplikasi"
            trackColor={{ false: c.line, true: c.accent }}
            thumbColor={c.surface}
          />
        </View>
        <PermRow label="Usage access" ok={status.usageAccess} action="Buka" onPress={() => UsageMonitor.openUsageAccessSettings()} />
        <PermRow
          label="Notifikasi"
          ok={perm.notif}
          action="Izinkan"
          onPress={() => PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)}
        />
        <PermRow label="Tanpa optimasi baterai" ok={perm.battery} action="Atur" onPress={() => UsageMonitor.openAppSettings()} />
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Never sleeping apps (Samsung)</Text>
            <Text variant="small">Settings → Battery → Background usage limits → Never sleeping apps → tambahkan self. Tandai bila sudah.</Text>
          </View>
          <Switch
            value={neverSleeping}
            onValueChange={(v) => setSetting('neverSleepingConfirmed', v)}
            accessibilityLabel="Never sleeping apps sudah diatur"
            trackColor={{ false: c.line, true: c.accent }}
            thumbColor={c.surface}
          />
        </View>
      </Tile>

      {rules.map((r) => (
        <Tile wide key={r.id}>
          <Text variant="kicker">{r.label}</Text>
          <ChipRow>
            {MODES.map((m) => (
              <Chip key={m.id} label={m.label} selected={r.mode === m.id} onPress={() => changeRule(r.id, { mode: m.id })} />
            ))}
          </ChipRow>
          {r.mode !== 'catat' ? (
            <View className="min-h-[52px] flex-row items-center gap-3">
              <Text className="flex-1">{r.mode === 'niat' ? 'Tanya niat, lalu tegur tiap' : 'Tegur tiap'}</Text>
              <IconButton
                icon={Minus}
                label={`Kurangi batas ${r.label}`}
                onPress={() => changeRule(r.id, { sessionLimitSec: Math.max(60, r.sessionLimitSec - 60) })}
              />
              <Text weight="bold" className="w-14 text-center">
                {Math.round(r.sessionLimitSec / 60)} mnt
              </Text>
              <IconButton
                icon={Plus}
                label={`Tambah batas ${r.label}`}
                onPress={() => changeRule(r.id, { sessionLimitSec: Math.min(3600, r.sessionLimitSec + 60) })}
              />
            </View>
          ) : (
            <Text variant="small">Hanya dicatat, tanpa notifikasi.</Text>
          )}
        </Tile>
      ))}

      <Tile wide>
        <Text variant="kicker">Kebiasaan</Text>
        <Row icon={ListChecks} label="Kelola kebiasaan" value={`${habitCount} aktif`} onPress={() => router.push('/kebiasaan')} />
      </Tile>

      <Tile wide>
        <Text variant="kicker">Shalat</Text>
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Lokasi jadwal</Text>
            <Text variant="small">
              {place ? `${place.lat.toFixed(2)}, ${place.lng.toFixed(2)} · diperbarui ${shortDay(dayKey(place.updatedAt), today).toLowerCase()} ${hm(place.updatedAt)}` : 'Belum ada'}
            </Text>
          </View>
          <Chip label={locating ? 'Mengambil…' : place ? 'Perbarui' : 'Ambil lokasi'} onPress={locating ? undefined : updatePlace} />
        </View>
        <Text variant="small">Lokasi kasar (±1 km), hanya disimpan di HP. Diperbarui otomatis saat pindah lebih dari 20 km.</Text>
        <Row icon={MapPin} label="Lokasi & tempat" value={locationOn ? 'Nyala' : 'Mati'} onPress={() => router.push('/tempat')} />
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Notifikasi waktu shalat</Text>
            <Text variant="small">{UsageMonitor.canScheduleExactAlarms() ? 'Tepat waktu' : 'Bisa terlambat beberapa menit'}</Text>
          </View>
          <Switch
            value={prayerNotif}
            onValueChange={(v) => changePrayer('prayerNotif', v)}
            accessibilityLabel="Notifikasi waktu shalat"
            trackColor={{ false: c.line, true: c.accent }}
            thumbColor={c.surface}
          />
        </View>
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Koreksi menit</Text>
            <Text variant="small">Metode Kemenag (20°/18°, ihtiyat 2 menit)</Text>
          </View>
          <IconButton icon={Minus} label="Kurangi koreksi" onPress={() => changePrayer('prayerCorrection', Math.max(-10, correction - 1))} />
          <Text weight="bold" className="w-12 text-center">
            {correction > 0 ? `+${correction}` : correction}
          </Text>
          <IconButton icon={Plus} label="Tambah koreksi" onPress={() => changePrayer('prayerCorrection', Math.min(10, correction + 1))} />
        </View>
      </Tile>

      <Tile wide>
        <Text variant="kicker">Berita</Text>
        <Row icon={Newspaper} label="Rekap berita pagi" value={newsOn ? '06.30' : 'Mati'} onPress={() => router.push('/berita')} />
      </Tile>

      <Tile wide>
        <Text variant="kicker">Kalender & puasa sunnah</Text>
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Koreksi Hijriah</Text>
            <Text variant="small">Hari ini: {formatHijri(toHijri(today, hijriCorrection))}</Text>
          </View>
          <IconButton icon={Minus} label="Kurangi koreksi Hijriah" onPress={() => changeCalendar('hijriCorrection', Math.max(-2, hijriCorrection - 1))} />
          <Text weight="bold" className="w-10 text-center">
            {hijriCorrection > 0 ? `+${hijriCorrection}` : hijriCorrection}
          </Text>
          <IconButton icon={Plus} label="Tambah koreksi Hijriah" onPress={() => changeCalendar('hijriCorrection', Math.min(2, hijriCorrection + 1))} />
        </View>
        <Text variant="small">Sesuaikan dengan ketetapan Kemenag bila tanggalnya berbeda.</Text>
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Pengingat puasa sunnah</Text>
            <Text variant="small">Senin, Kamis, Ayyamul Bidh · pukul 20.00 malam sebelumnya</Text>
          </View>
          <Switch
            value={fastReminder}
            onValueChange={(v) => changeCalendar('fastReminder', v)}
            accessibilityLabel="Pengingat puasa sunnah"
            trackColor={{ false: c.line, true: c.accent }}
            thumbColor={c.surface}
          />
        </View>
      </Tile>

      <SoundSettings />

      <Tile wide>
        <Text variant="kicker">Pengingat</Text>
        {(
          [
            ['gapReminder', gapReminder, 'Kemarin belum tercatat', `Pukul ${GAP_REMINDER_AT}, bila ada shalat atau tidur kemarin yang kosong`],
            ['journalReminder', journalReminder, 'Pengingat jurnal', 'Setiap hari, sekitar 1 jam setelah Isya'],
            ['muhasabahReminder', muhasabahReminder, 'Pengingat muhasabah', 'Ahad, sekitar 30 menit setelah Isya'],
          ] as const
        ).map(([key, value, label, sub]) => (
          <View key={key} className="min-h-[52px] flex-row items-center gap-3">
            <View className="flex-1">
              <Text>{label}</Text>
              <Text variant="small">{sub}</Text>
            </View>
            <Switch
              value={value}
              onValueChange={(v) => changeDaily(key, v)}
              accessibilityLabel={label}
              trackColor={{ false: c.line, true: c.accent }}
              thumbColor={c.surface}
            />
          </View>
        ))}
      </Tile>

      <Tile wide>
        <Text variant="kicker">Backup</Text>
        <Text variant="small">
          Semua data hanya ada di HP ini. {lastBackupAt ? `Backup terakhir ${formatDuration(Date.now() - lastBackupAt)} lalu.` : 'Belum pernah dibackup.'}
        </Text>
        <Button label={backupBusy ? 'Memproses…' : 'Buat backup dan bagikan'} disabled={backupBusy} onPress={doExport} />
        <Button label="Pulihkan dari file backup" kind="ghost" onPress={() => setRestoreConfirm(true)} />
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Pengingat backup</Text>
            <Text variant="small">Jumat pukul 20.00</Text>
          </View>
          <Switch
            value={backupReminder}
            onValueChange={(v) => changeDaily('backupReminder', v)}
            accessibilityLabel="Pengingat backup"
            trackColor={{ false: c.line, true: c.accent }}
            thumbColor={c.surface}
          />
        </View>
      </Tile>

      <Sheet visible={restoreConfirm} onClose={() => setRestoreConfirm(false)} title="Pulihkan dari backup?">
        <Text variant="small">Semua data di HP ini akan diganti dengan isi file backup yang kamu pilih. Data sekarang yang belum dibackup akan hilang.</Text>
        <Button label="Pilih file dan pulihkan" onPress={doRestore} />
        <Button label="Batal" kind="ghost" onPress={() => setRestoreConfirm(false)} />
      </Sheet>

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
        <Row icon={Activity} label="Debug pemantau" onPress={() => router.push('/debug-pemantau')} />
      </Tile>
    </Screen>
  );
}
