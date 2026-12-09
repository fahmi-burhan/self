import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Clock } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { hm } from '@/lib/days';
import { useColors } from '@/theme';

import { Text } from './Text';

/** Isian jam "HH.mm" dengan pemilih jam bawaan Android (24 jam). */
export function TimeField({ label, value, onChange, placeholder }: { label: string; value: string | null; onChange: (v: string) => void; placeholder?: string }) {
  const c = useColors();
  const open = () => {
    const now = new Date();
    const [h, m] = (value ?? hm(now.getTime())).split('.').map(Number);
    DateTimePickerAndroid.open({
      value: new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m),
      mode: 'time',
      is24Hour: true,
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(hm(date.getTime()));
      },
    });
  };
  return (
    <View className="flex-1 gap-1">
      <Text variant="small" weight="semibold" tone="ink">
        {label}
      </Text>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? placeholder ?? 'belum diisi'}. Ketuk untuk memilih jam.`}
        android_ripple={{ color: c.line }}
        className="min-h-[48px] flex-row items-center gap-2 overflow-hidden rounded-xl border border-line bg-surface-2 px-3">
        <Clock size={16} color={c.muted} strokeWidth={1.8} />
        <Text tone={value ? 'ink' : 'muted'}>{value ?? placeholder ?? 'Pilih jam'}</Text>
      </Pressable>
    </View>
  );
}
