import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Keyboard, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';

const ENTER_MS = 240;
const EXIT_MS = 180; // keluar sedikit lebih cepat dari masuk

/**
 * Bottom sheet: latar gelap memudar di tempat, hanya panel yang naik dari bawah.
 * Ketuk area gelap atau tombol kembali untuk menutup. Menghormati "kurangi gerakan" sistem.
 * Saat keyboard muncul, panel naik di atasnya (jendela tidak mengecil sendiri di mode edge-to-edge).
 */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const [panelHeight, setPanelHeight] = useState(480);
  const progress = useRef(new Animated.Value(0)).current;
  const reduceMotion = useRef(false);
  const [keyboard, setKeyboard] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((v) => {
      reduceMotion.current = v;
    });
  }, []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: reduceMotion.current ? 0 : ENTER_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(progress, {
        toValue: 0,
        duration: reduceMotion.current ? 0 : EXIT_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [panelHeight, 0] });

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 justify-end">
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]} className="bg-black/50">
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Tutup" />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setPanelHeight(e.nativeEvent.layout.height)}
          style={{ transform: [{ translateY }], paddingBottom: (keyboard > 0 ? keyboard : insets.bottom) + 20 }}
          className="gap-3 rounded-t-[24px] bg-surface px-4 pt-2.5">
          <View className="h-1 w-10 self-center rounded-full bg-line" />
          <Text variant="title" size={17}>
            {title}
          </Text>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}
