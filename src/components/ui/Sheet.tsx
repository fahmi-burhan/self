import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';

/** Bottom sheet sederhana berbasis Modal. Ketuk area gelap untuk menutup. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable className="flex-1 bg-black/50" onPress={onClose} accessibilityLabel="Tutup" />
      <View className="gap-3 rounded-t-[24px] bg-surface px-4 pt-2.5" style={{ paddingBottom: insets.bottom + 20 }}>
        <View className="h-1 w-10 self-center rounded-full bg-line" />
        <Text variant="title" size={17}>
          {title}
        </Text>
        {children}
      </View>
    </Modal>
  );
}
