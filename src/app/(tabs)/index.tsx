import { router } from 'expo-router';
import { Lock, Plus, Settings } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { LogHabitSheet } from '@/components/LogHabitSheet';
import { useMonitorStatus } from '@/components/MonitorSync';
import { Button, Chip, ChipRow, IconButton, Screen, Text, Tile, TileRow, useToast } from '@/components/ui';
import { setSessionIntent, useDaySessions, useHabits, useSetting } from '@/db/data';
import { dayKey, formatDay, formatDuration, hm, shortDay } from '@/lib/days';
import { dayTotals, observationState, type Intent } from '@/lib/monitor';
import { useColors } from '@/theme';

// Ubin bertanda "contoh" (niat pekan, shalat, tidur, jurnal) tersambung di M5–M7.
const PRAYERS = [
  { name: 'Subuh', time: '04.05', state: 'Masjid · jamaah', done: true },
  { name: 'Dzuhur', time: '11.42', state: 'Jamaah', done: true },
  { name: 'Ashar', time: '15.07', state: 'belum dicatat', due: true },
  { name: 'Maghrib', time: '17.54', state: 'nanti' },
  { name: 'Isya', time: '19.07', state: 'nanti' },
];

const INTENT_LABEL: Record<Intent, string> = { belajar: 'Belajar', hiburan: 'Hiburan', lainnya: 'Lainnya' };

function Dot({ color }: { color: string }) {
  return <View className="h-2 w-2 rounded-[3px]" style={{ backgroundColor: color }} />;
}

function Kicker({ color, label, sample }: { color: string; label: string; sample?: boolean }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <Dot color={color} />
      <Text variant="kicker">{label}</Text>
      {sample ? (
        <Text size={11} tone="muted">
          · contoh
        </Text>
      ) : null}
    </View>
  );
}

function MonitorBanner() {
  const status = useMonitorStatus();
  const monitorEnabled = useSetting('monitorEnabled', false);
  const observationStart = useSetting<string | null>('observationStart', null);
  const today = dayKey();
  const obs = observationState(observationStart, today);

  if (!monitorEnabled) {
    return (
      <Tile wide tone="soft">
        <Text variant="kicker">Pemantau belum menyala</Text>
        <Text>Nyalakan untuk mulai mencatat YouTube dan Facebook. 14 hari pertama hanya mengamati, tanpa teguran.</Text>
        <Button label="Buka Aturan" onPress={() => router.push('/aturan')} />
      </Tile>
    );
  }
  if (!status.usageAccess || !status.running) {
    return (
      <View className="gap-1 rounded-[14px] bg-warn-soft px-3 py-2.5">
        <Text weight="bold" tone="warn">
          {status.usageAccess ? 'Pemantau tidak berjalan' : 'Izin Usage access dicabut'}
        </Text>
        <Text tone="warn" size={13}>
          {status.lastTick ? `Terakhir tercatat ${hm(status.lastTick)}. ` : ''}Data setelahnya ditandai tidak tercatat. Periksa di Aturan.
        </Text>
      </View>
    );
  }
  if (obs.status === 'berjalan') {
    return (
      <View className="gap-1 rounded-[14px] bg-dawn-soft px-3 py-2.5">
        <Text weight="bold" tone="dawn">
          Mode observasi · hari {obs.day} dari 14
        </Text>
        <Text tone="dawn" size={13}>
          Mencatat dan bertanya niat, belum menegur. Teguran aktif setelah {shortDay(obs.endDay, today)}.
        </Text>
      </View>
    );
  }
  return null;
}

export default function Beranda() {
  const c = useColors();
  const toast = useToast();
  const habits = useHabits();
  const [sheet, setSheet] = useState<{ habitId: string | null } | null>(null);
  const today = dayKey();
  const sessions = useDaySessions(today);
  const totals = dayTotals(today, sessions);
  const unlabeled = sessions.filter((s) => s.intent === null);

  return (
    <Screen
      title={formatDay(today, today).split(' · ')[1]}
      subtitle="Ubin bertanda contoh belum tersambung"
      right={<IconButton icon={Settings} label="Aturan" onPress={() => router.push('/aturan')} />}>
      <MonitorBanner />

      <Tile wide tone="soft">
        <Text variant="kicker">Niat pekan ini · contoh</Text>
        <Text weight="semibold" size={16}>
          Tidak membuka Facebook setelah Isya.
        </Text>
      </Tile>

      <TileRow>
        <Tile>
          <Kicker color={c['dawn-bar']} label="Hiburan" />
          <Text variant="big">
            {totals.hiburanMin}
            <Text variant="small"> mnt</Text>
          </Text>
          <Text variant="small">belajar {totals.belajarMin} mnt</Text>
        </Tile>
        <Tile>
          <Kicker color={c.muted} label="Tanpa niat" />
          <Text variant="big">
            {totals.tanpaNiatCount}
            <Text variant="small"> sesi</Text>
          </Text>
          <Text variant="small">{totals.tanpaNiatMin} mnt belum diberi niat</Text>
        </Tile>
      </TileRow>

      {unlabeled.length > 0 ? (
        <Tile wide>
          <Text variant="kicker">Untuk apa sesi ini?</Text>
          {unlabeled.map((s) => (
            <View key={s.id} className="gap-1.5 border-t border-line pt-2">
              <Text size={14}>
                <Text weight="bold" size={14}>
                  {s.label}
                </Text>
                <Text variant="small">
                  {'  '}
                  {hm(s.startAt)}–{hm(s.endAt)} · {formatDuration(s.endAt - s.startAt)}
                </Text>
              </Text>
              <ChipRow>
                {(Object.keys(INTENT_LABEL) as Intent[]).map((i) => (
                  <Chip
                    key={i}
                    label={INTENT_LABEL[i]}
                    onPress={() => {
                      setSessionIntent(s.id, i);
                      toast(`${s.label} ${hm(s.startAt)} diberi niat: ${INTENT_LABEL[i].toLowerCase()}.`);
                    }}
                  />
                ))}
              </ChipRow>
            </View>
          ))}
        </Tile>
      ) : null}

      <Tile wide>
        <View className="flex-row items-center justify-between">
          <Kicker color={c.accent} label="Shalat" sample />
          <View className="flex-row items-center gap-1.5">
            <Text weight="bold">Ashar</Text>
            <Text variant="small">15.07</Text>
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
              <Text weight="bold" size={12}>
                {p.name}
              </Text>
              <Text size={12} tone="muted">
                {p.time}
              </Text>
              <Text className="text-center" weight="semibold" size={11} tone={p.done ? 'accent' : p.due ? 'dawn' : 'muted'}>
                {p.state}
              </Text>
            </View>
          ))}
        </View>
      </Tile>

      <TileRow>
        <Tile>
          <Kicker color={c.ink} label="Tidur" sample />
          <Text variant="big">
            5<Text variant="small">j </Text>10<Text variant="small">m</Text>
          </Text>
          <Text variant="small">22.48 – 03.58</Text>
        </Tile>
        <Tile onPress={() => router.navigate('/catatan')} accessibilityLabel="Buka jurnal">
          <Kicker color={c.accent + '73'} label="Jurnal" sample />
          <Text weight="semibold">Belum ditulis</Text>
          <Text variant="small">pengingat ba'da Isya</Text>
        </Tile>
      </TileRow>

      <Tile wide>
        <Text variant="kicker">Catat cepat</Text>
        <ChipRow>
          {habits.map((h) => (
            <Chip
              key={h.id}
              label={h.hidden ? (h.alias ?? 'Tersamar') : h.name}
              icon={h.hidden ? Lock : undefined}
              onPress={() => setSheet({ habitId: h.id })}
            />
          ))}
          <Chip label="Pilih" icon={Plus} onPress={() => setSheet({ habitId: null })} />
        </ChipRow>
        <Text variant="small">Bisa diisi mundur, termasuk untuk kemarin.</Text>
      </Tile>

      <LogHabitSheet visible={sheet !== null} onClose={() => setSheet(null)} habits={habits} habitId={sheet?.habitId} />
    </Screen>
  );
}
