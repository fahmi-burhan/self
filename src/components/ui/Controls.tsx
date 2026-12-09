import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { useColors } from '@/theme';

import { Text } from './Text';

/** Tombol ikon 48×48 dp dengan label untuk pembaca layar. */
export function IconButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      android_ripple={{ color: c.line, borderless: false }}
      className="h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface">
      <Icon size={22} color={c.ink} strokeWidth={1.8} />
    </Pressable>
  );
}

/** Chip pilihan; tinggi visual 40 dp, area sentuh diperluas jadi 48 dp. */
export function Chip({ label, selected, onPress, icon: Icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: LucideIcon }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      android_ripple={{ color: c.line }}
      className={`min-h-[40px] flex-row items-center gap-1.5 overflow-hidden rounded-full border px-3.5 ${
        selected ? 'border-accent bg-accent' : 'border-line bg-surface'
      }`}>
      {Icon ? <Icon size={14} color={selected ? c['accent-ink'] : c.muted} strokeWidth={2} /> : null}
      <Text weight="semibold" size={13} tone={selected ? 'accent-ink' : 'ink'} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return <View className="flex-row flex-wrap gap-2">{children}</View>;
}

/** Tombol utama (accent) atau sekunder (ghost), tinggi 48 dp. */
export function Button({ label, onPress, kind = 'primary', disabled }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost'; disabled?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      android_ripple={{ color: c.line }}
      className={`min-h-[48px] items-center justify-center overflow-hidden rounded-[14px] px-4 ${
        kind === 'primary' ? (disabled ? 'bg-line' : 'bg-accent') : 'border border-line bg-surface-2'
      }`}>
      <Text weight="bold" tone={kind === 'primary' ? 'accent-ink' : 'ink'}>
        {label}
      </Text>
    </Pressable>
  );
}
