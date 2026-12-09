import { useEffect, useState } from 'react';
import { AppState, Switch, View } from 'react-native';

import { Planned } from '@/components/Planned';
import { Button, Screen, Sheet, Text, Tile, useToast } from '@/components/ui';
import { setSetting, useSetting } from '@/db/data';
import { deleteAllSamples, useSampleStats } from '@/db/finance';
import { dayKey, hm, shortDay } from '@/lib/days';
import { BANK_APPS } from '@/lib/monitor';
import { useColors } from '@/theme';

import UsageMonitor from '../../../modules/usage-monitor';

export default function Keuangan() {
  const c = useColors();
  const toast = useToast();
  const stats = useSampleStats();
  const enabled = useSetting('notifReader', true);
  const [access, setAccess] = useState(UsageMonitor.hasNotificationAccess());
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setAccess(UsageMonitor.hasNotificationAccess()));
    return () => sub.remove();
  }, []);

  const today = dayKey();
  const total = stats.reduce((a, s) => a + s.n, 0);

  return (
    <Screen title="Keuangan" subtitle="BSI, wondr by BNI, DANA">
      <Tile wide>
        <Text variant="kicker">Sampel notifikasi</Text>
        <Text variant="small">
          Notifikasi ketiga aplikasi ini direkam mentah sebagai bahan pembaca transaksi di Fase 2. Hanya disimpan di HP, terhapus otomatis setelah 90
          hari. Notifikasi aplikasi lain tidak pernah dibaca.
        </Text>
        {!access ? (
          <View className="gap-2 rounded-xl bg-warn-soft p-3">
            <Text weight="bold" tone="warn">
              Akses notifikasi belum diizinkan
            </Text>
            <Text size={13} tone="warn">
              Buka pengaturan, pilih "self · sampel notifikasi bank", lalu nyalakan.
            </Text>
            <Button label="Buka pengaturan akses notifikasi" onPress={() => UsageMonitor.openNotificationAccessSettings()} />
          </View>
        ) : (
          <View className="min-h-[52px] flex-row items-center gap-3">
            <Text className="flex-1">Rekam sampel</Text>
            <Switch
              value={enabled}
              onValueChange={(v) => {
                setSetting('notifReader', v);
                UsageMonitor.setNotifReaderEnabled(v);
              }}
              accessibilityLabel="Rekam sampel notifikasi bank"
              trackColor={{ false: c.line, true: c.accent }}
              thumbColor={c.surface}
            />
          </View>
        )}
        {Object.entries(BANK_APPS).map(([pkg, label]) => {
          const s = stats.find((x) => x.packageName === pkg);
          return (
            <View key={pkg} className="min-h-[44px] flex-row items-center justify-between border-t border-line">
              <Text>{label}</Text>
              <Text variant="small">
                {s ? `${s.n} sampel · terakhir ${shortDay(dayKey(s.last ?? 0), today).toLowerCase()} ${hm(s.last ?? 0)}` : 'belum ada'}
              </Text>
            </View>
          );
        })}
        {total > 0 ? <Button label="Hapus semua sampel" kind="ghost" onPress={() => setConfirm(true)} /> : null}
      </Tile>

      <Planned milestone="Fase 2" items={['Transaksi otomatis dari notifikasi', 'Antrean "perlu dicek"', 'Ringkasan per bulan Hijriah']} />

      <Sheet visible={confirm} onClose={() => setConfirm(false)} title="Hapus semua sampel?">
        <Text variant="small">{total} sampel notifikasi akan dihapus permanen dari HP. Tindakan ini tidak bisa dibatalkan.</Text>
        <Button
          label={`Hapus ${total} sampel`}
          onPress={() => {
            deleteAllSamples();
            setConfirm(false);
            toast('Semua sampel dihapus.');
          }}
        />
        <Button label="Batal" kind="ghost" onPress={() => setConfirm(false)} />
      </Sheet>
    </Screen>
  );
}
