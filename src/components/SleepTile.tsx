import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { saveSleep, useLastNight, useMorningNapCount } from '@/db/sleep';
import { addDays, atTime, dayKey, formatDuration, hm } from '@/lib/days';
import { useColors } from '@/theme';

import { Button, Sheet, Text, TimeField, Tile, useToast } from './ui';

const SOURCE_LABEL = { estimasi: 'perkiraan', terkonfirmasi: 'terkonfirmasi', manual: 'diisi manual' } as const;

/** Jam tidur: jam ≥ 12 dianggap malam sebelumnya. */
function toRange(day: string, start: string, end: string) {
  const startDay = Number(start.split('.')[0]) >= 12 ? addDays(day, -1) : day;
  return { startAt: atTime(startDay, start), endAt: atTime(day, end) };
}

/** Ubin tidur semalam (PRD §5.5): perkiraan dari layar, konfirmasi atau ubah. */
export function SleepTile() {
  const c = useColors();
  const toast = useToast();
  const today = dayKey();
  const night = useLastNight(today);
  const naps = useMorningNapCount(today);
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState('22.00');
  const [end, setEnd] = useState('04.00');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStart(night ? hm(night.startAt) : '22.00');
    setEnd(night ? hm(night.endAt) : '04.00');
    setError(null);
  }, [open, night]);

  const save = (source: 'terkonfirmasi' | 'manual') => {
    const r = toRange(today, start, end);
    if (r.endAt <= r.startAt) return setError('Jam bangun harus setelah jam tidur.');
    if (r.endAt > Date.now()) return setError('Jam bangun belum terjadi.');
    saveSleep({ ...r, kind: 'malam', source }, night?.id);
    toast(source === 'terkonfirmasi' ? 'Tidur semalam terkonfirmasi.' : 'Tidur semalam tersimpan.');
    setOpen(false);
  };

  const unchanged = night && hm(night.startAt) === start && hm(night.endAt) === end;

  return (
    <Tile onPress={() => setOpen(true)} accessibilityLabel="Tidur semalam, ketuk untuk mengonfirmasi atau mengubah">
      <View className="flex-row items-center gap-1.5">
        <View className="h-2 w-2 rounded-[3px]" style={{ backgroundColor: c.ink }} />
        <Text variant="kicker">Tidur</Text>
      </View>
      {night ? (
        <>
          <Text variant="big">{formatDuration(night.endAt - night.startAt).replace(' mnt', 'm').replace(' j ', 'j ')}</Text>
          <Text variant="small">
            {hm(night.startAt)} – {hm(night.endAt)} · {SOURCE_LABEL[night.source]}
          </Text>
        </>
      ) : (
        <>
          <Text weight="semibold">Belum tercatat</Text>
          <Text variant="small">ketuk untuk mengisi</Text>
        </>
      )}
      {naps > 0 ? <Text variant="small">tidur pagi {naps}×</Text> : null}

      <Sheet visible={open} onClose={() => setOpen(false)} title="Tidur semalam">
        {night?.source === 'estimasi' ? <Text variant="small">Perkiraan dari layar mati terpanjang. Benar, atau ubah jamnya.</Text> : null}
        <View className="flex-row gap-3">
          <TimeField label="Tidur" value={start} onChange={(v) => (setStart(v), setError(null))} />
          <TimeField label="Bangun" value={end} onChange={(v) => (setEnd(v), setError(null))} />
        </View>
        {error ? (
          <Text tone="warn" weight="semibold" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        {night?.source === 'estimasi' && unchanged ? (
          <Button label="Benar" onPress={() => save('terkonfirmasi')} />
        ) : (
          <Button label="Simpan" onPress={() => save('manual')} />
        )}
      </Sheet>
    </Tile>
  );
}
