import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/**
 * Tinggi keyboard (0 bila tertutup). Di Android mode edge-to-edge jendela tidak mengecil saat
 * keyboard muncul, jadi layar dan sheet memberi ruang sendiri setinggi ini.
 */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}
