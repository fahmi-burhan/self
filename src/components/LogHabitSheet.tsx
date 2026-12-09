import { Lock } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { addHabitLog } from '@/db/data';
import type { Habit } from '@/db/schema';
import { addDays, atTime, dayKey, hm, shortDay } from '@/lib/days';

import { Button, Chip, ChipRow, Sheet, Text, TimeField, useToast } from './ui';

type Props = {
  visible: boolean;
  onClose: () => void;
  habits: Pick<Habit, 'id' | 'name' | 'alias' | 'hidden' | 'form'>[];
  /** kebiasaan yang langsung terpilih; kosong = pilih dari daftar */
  habitId?: string | null;
  /** hari bawaan (YYYY-MM-DD); default hari ini */
  day?: string;
};

/** Catat satu kebiasaan, termasuk untuk hari sebelumnya (isi mundur). */
export function LogHabitSheet({ visible, onClose, habits, habitId, day }: Props) {
  const toast = useToast();
  const today = dayKey();
  const [selected, setSelected] = useState<string | null>(habitId ?? null);
  const [forDay, setForDay] = useState(day ?? today);
  const [start, setStart] = useState<string>(hm(Date.now()));
  const [end, setEnd] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Setel ulang isian setiap kali sheet dibuka.
  useEffect(() => {
    if (!visible) return;
    setSelected(habitId ?? null);
    setForDay(day ?? today);
    setStart(hm(Date.now()));
    setEnd(null);
    setError(null);
  }, [visible, habitId, day, today]);

  const habit = habits.find((h) => h.id === selected);
  const dayOptions = Array.from(new Set([today, addDays(today, -1), addDays(today, -2), forDay])).sort().reverse();

  const save = () => {
    if (!habit) return setError('Pilih kebiasaannya dulu.');
    const startAt = atTime(forDay, start);
    let endAt: number | null = null;
    if (habit.form === 'durasi' && end) {
      endAt = atTime(forDay, end);
      if (endAt <= startAt) return setError('Jam selesai harus setelah jam mulai.');
    }
    if (startAt > Date.now()) return setError('Jam mulai belum terjadi.');
    addHabitLog({ habitId: habit.id, startAt, endAt });
    const when = shortDay(forDay, today);
    toast(`${habit.hidden ? (habit.alias ?? 'Tersamar') : habit.name} ${start} dicatat untuk ${when === 'Hari ini' || when === 'Kemarin' ? when.toLowerCase() : when}.`);
    onClose();
  };

  // Pesan galat hilang begitu isian terkait diubah.
  const change = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setError(null);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={habit ? `Catat: ${habit.hidden ? (habit.alias ?? 'Tersamar') : habit.name}` : 'Catat kebiasaan'}>
      {!habitId ? (
        <ChipRow>
          {habits.map((h) => (
            <Chip
              key={h.id}
              label={h.hidden ? (h.alias ?? 'Tersamar') : h.name}
              icon={h.hidden ? Lock : undefined}
              selected={h.id === selected}
              onPress={() => change(setSelected)(h.id)}
            />
          ))}
        </ChipRow>
      ) : null}

      <View className="gap-1">
        <Text variant="small" weight="semibold" tone="ink">
          Hari
        </Text>
        <ChipRow>
          {dayOptions.map((d) => (
            <Chip key={d} label={shortDay(d, today)} selected={d === forDay} onPress={() => change(setForDay)(d)} />
          ))}
        </ChipRow>
      </View>

      <View className="flex-row gap-3">
        <TimeField label={habit?.form === 'durasi' ? 'Mulai' : 'Jam'} value={start} onChange={change(setStart)} />
        {habit?.form === 'durasi' ? <TimeField label="Selesai" value={end} onChange={change(setEnd)} placeholder="Opsional" /> : null}
      </View>

      {error ? (
        <Text tone="warn" weight="semibold" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label="Simpan" onPress={save} />
    </Sheet>
  );
}
