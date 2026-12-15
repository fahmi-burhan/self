import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useKeyboardHeight } from './useKeyboardHeight';

/** Ruang di bawah konten agar tidak tertutup menu bawah melayang. */
export const TAB_BAR_SPACE = 104;

type Props = {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  left?: ReactNode;
  children: ReactNode;
  /** false untuk layar di luar tab (tanpa menu bawah). */
  withTabBar?: boolean;
};

export function Screen({ title, subtitle, right, left, children, withTabBar = true }: Props) {
  // Keyboard terbuka: area gulir dipendekkan sampai tepat di atas keyboard, sehingga isian yang
  // sedang diketik tetap terlihat dan sisa layar bisa digulir tanpa menutup keyboard.
  const keyboard = useKeyboardHeight();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} className="flex-1 bg-bg" style={keyboard > 0 ? { paddingBottom: keyboard } : undefined}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: keyboard > 0 ? 24 : withTabBar ? TAB_BAR_SPACE : 32, gap: 14 }}
        keyboardShouldPersistTaps="handled">
        <View className="min-h-[48px] flex-row items-center gap-3">
          {left}
          <View className="flex-1">
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text variant="small">{subtitle}</Text> : null}
          </View>
          {right}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
