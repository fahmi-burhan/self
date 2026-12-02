import { useColorScheme } from 'react-native';

import { palette, type Palette } from './palette';

export { palette } from './palette';
export type { ColorToken, Palette } from './palette';

/** Warna aktif sesuai mode terang/gelap HP, untuk ikon dan nilai yang tidak bisa memakai className. */
export function useColors(): Palette {
  return useColorScheme() === 'dark' ? palette.dark : palette.light;
}

/** Nama font yang ditanam (config plugin expo-font). Nama = nama file tanpa .ttf. */
export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  arab: 'Amiri_400Regular',
  arabBold: 'Amiri_700Bold',
} as const;
