import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useColors } from '@/theme';

type Props = {
  children: ReactNode;
  /** isi dua kolom penuh di grid bento */
  wide?: boolean;
  /** latar biru lembut, untuk ubin niat */
  tone?: 'default' | 'soft';
  onPress?: () => void;
  accessibilityLabel?: string;
  className?: string;
};

/** Ubin bento: permukaan berbingkai tipis, sudut 18. */
export function Tile({ children, wide, tone = 'default', onPress, accessibilityLabel, className = '' }: Props) {
  const c = useColors();
  const base =
    `${wide ? 'w-full' : 'flex-1 min-w-[140px]'} rounded-[18px] p-3 gap-1.5 ` +
    (tone === 'soft' ? 'bg-accent-soft border border-transparent ' : 'bg-surface border border-line ') +
    className;
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        android_ripple={{ color: c.line }}
        className={`${base} overflow-hidden`}>
        {children}
      </Pressable>
    );
  }
  return <View className={base}>{children}</View>;
}

/** Baris ubin: dua ubin berdampingan. */
export function TileRow({ children }: { children: ReactNode }) {
  return <View className="flex-row gap-2.5">{children}</View>;
}
