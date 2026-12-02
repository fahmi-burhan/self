import { House, List, Moon, Target, Wallet, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from 'expo-router/js-tabs';

import { useColors } from '@/theme';

/** Ikon dan label (untuk pembaca layar) per nama route di src/app/(tabs). */
export const TAB_ITEMS: Record<string, { icon: LucideIcon; label: string }> = {
  index: { icon: House, label: 'Beranda' },
  catatan: { icon: List, label: 'Catatan' },
  rencana: { icon: Target, label: 'Rencana' },
  keuangan: { icon: Wallet, label: 'Keuangan' },
  muhasabah: { icon: Moon, label: 'Muhasabah' },
};

/**
 * Menu bawah melayang, ikon saja (gaya Minimalism + Ubin).
 * Tidak menempel ke tepi; tab aktif memakai latar ink penuh.
 */
export function FloatingTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View
      className="absolute left-4 right-4 flex-row gap-1 rounded-[22px] border border-line bg-surface p-1.5"
      style={{
        bottom: insets.bottom + 12,
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
        elevation: 8,
      }}
      accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const item = TAB_ITEMS[route.name];
        if (!item) return null;
        const focused = state.index === index;
        const Icon = item.icon;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: focused }}
            android_ripple={{ color: c.line, borderless: false }}
            onPress={() => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            }}
            onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            className={`h-12 flex-1 items-center justify-center overflow-hidden rounded-2xl ${focused ? 'bg-ink' : ''}`}>
            <Icon size={22} strokeWidth={1.8} color={focused ? c.bg : c.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}
