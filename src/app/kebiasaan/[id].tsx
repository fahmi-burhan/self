import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { Button, Chip, ChipRow, IconButton, Screen, Sheet, Text, TextField, Tile, useToast } from '@/components/ui';
import { useHabits } from '@/db/data';
import { addHabit, deleteHabit, habitLogCount, isFastHabit, updateHabit } from '@/db/habits';
import { cleanHabit, validateHabit, type HabitErrors, type HabitForm, type HabitInput, type HabitKind } from '@/lib/habit';
import { useColors } from '@/theme';

const KINDS: { id: HabitKind; label: string }[] = [
  { id: 'baik', label: 'Ingin dijaga' },
  { id: 'buruk', label: 'Ingin dikurangi' },
  { id: 'netral', label: 'Netral' },
];
const FORMS: { id: HabitForm; label: string; hint: string }[] = [
  { id: 'titik', label: 'Sekali ketuk', hint: 'Dicatat jamnya saja, misalnya Dhuha.' },
  { id: 'durasi', label: 'Ada durasi', hint: 'Dicatat jam mulai dan selesai, misalnya Tilawah.' },
];

const EMPTY: HabitInput = { name: '', kind: 'baik', form: 'titik', hidden: false, alias: '' };

export default function HabitFormScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'baru';
  const habits = useHabits();
  const existing = habits.find((h) => h.id === id);

  // Tunggu data kebiasaan termuat sebelum mengisi form ubah.
  if (!isNew && !existing) {
    return (
      <Screen title="Ubah kebiasaan" withTabBar={false} left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}>
        <Text variant="small">Memuat…</Text>
      </Screen>
    );
  }

  const initial: HabitInput = existing
    ? { name: existing.name, kind: existing.kind, form: existing.form, hidden: existing.hidden, alias: existing.alias ?? '' }
    : EMPTY;
  const others = habits.filter((h) => h.id !== id).map((h) => ({ name: h.name, alias: h.hidden ? h.alias : null }));

  return <HabitFormBody key={id} id={isNew ? null : id} initial={initial} others={others} />;
}

function HabitFormBody({ id, initial, others }: { id: string | null; initial: HabitInput; others: { name: string; alias: string | null }[] }) {
  const c = useColors();
  const toast = useToast();
  const [input, setInput] = useState(initial);
  const [errors, setErrors] = useState<HabitErrors>({});
  const [confirm, setConfirm] = useState<{ logs: number; fast: boolean } | null>(null);

  // Galat per isian hilang begitu isian terkait diubah.
  const change = (patch: Partial<HabitInput>, clears: (keyof HabitErrors)[] = []) => {
    setInput((prev) => ({ ...prev, ...patch }));
    if (clears.some((k) => errors[k])) setErrors((prev) => ({ ...prev, ...Object.fromEntries(clears.map((k) => [k, undefined])) }));
  };

  const save = () => {
    const found = validateHabit(input, others);
    if (found.name || found.alias) {
      setErrors(found);
      return;
    }
    const clean = cleanHabit(input);
    if (id) updateHabit(id, clean);
    else addHabit(clean);
    toast(id ? 'Kebiasaan disimpan.' : `${clean.hidden ? clean.alias : clean.name} ditambahkan.`);
    router.back();
  };

  const remove = () => {
    if (!id) return;
    deleteHabit(id);
    setConfirm(null);
    toast('Kebiasaan dihapus. Catatan lamanya tetap tersimpan.');
    router.back();
  };

  const formHint = FORMS.find((f) => f.id === input.form)?.hint;

  return (
    <Screen
      title={id ? 'Ubah kebiasaan' : 'Kebiasaan baru'}
      withTabBar={false}
      left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}>
      <Tile wide>
        <TextField
          label="Nama"
          value={input.name}
          onChangeText={(name) => change({ name }, ['name', 'alias'])}
          error={errors.name}
          placeholder="misalnya Olahraga"
          maxLength={60}
          autoCapitalize="sentences"
          returnKeyType="done"
        />

        <View className="gap-1.5">
          <Text variant="small" weight="semibold" tone="ink">
            Jenis
          </Text>
          <ChipRow>
            {KINDS.map((k) => (
              <Chip key={k.id} label={k.label} selected={input.kind === k.id} onPress={() => change({ kind: k.id })} />
            ))}
          </ChipRow>
        </View>

        <View className="gap-1.5">
          <Text variant="small" weight="semibold" tone="ink">
            Cara mencatat
          </Text>
          <ChipRow>
            {FORMS.map((f) => (
              <Chip key={f.id} label={f.label} selected={input.form === f.id} onPress={() => change({ form: f.id })} />
            ))}
          </ChipRow>
          {formHint ? <Text variant="small">{formHint}</Text> : null}
        </View>
      </Tile>

      <Tile wide>
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Tersamar</Text>
            <Text variant="small">Untuk hal yang sangat pribadi. Di luar layar ini hanya nama samarannya yang tampil.</Text>
          </View>
          <Switch
            value={input.hidden}
            onValueChange={(hidden) => change({ hidden }, ['alias'])}
            accessibilityLabel="Tersamar"
            trackColor={{ false: c.line, true: c.accent }}
            thumbColor={c.surface}
          />
        </View>
        {input.hidden ? (
          <TextField
            label="Nama samaran"
            value={input.alias}
            onChangeText={(alias) => change({ alias }, ['alias'])}
            error={errors.alias}
            placeholder="misalnya Kebiasaan B"
            maxLength={60}
            hint="Yang tampil di Beranda, linimasa, dan notifikasi."
          />
        ) : null}
      </Tile>

      <Button label={id ? 'Simpan' : 'Tambah'} onPress={save} />
      {id ? <Button label="Hapus kebiasaan" kind="ghost" onPress={() => setConfirm({ logs: habitLogCount(id), fast: isFastHabit(id) })} /> : null}

      <Sheet visible={confirm !== null} onClose={() => setConfirm(null)} title={`Hapus ${initial.name}?`}>
        <Text variant="small">
          {confirm?.logs
            ? `Kebiasaan ini hilang dari Catat cepat. ${confirm.logs} catatan lamanya tetap tersimpan dan tampil di linimasa.`
            : 'Kebiasaan ini hilang dari Catat cepat.'}
          {confirm?.fast ? ' Jawaban "Niat puasa" dari pengingat tidak akan dicatat lagi.' : ''}
        </Text>
        <Button label="Hapus" onPress={remove} />
        <Button label="Batal" kind="ghost" onPress={() => setConfirm(null)} />
      </Sheet>
    </Screen>
  );
}
