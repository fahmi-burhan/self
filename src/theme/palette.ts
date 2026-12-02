/**
 * Token warna "biru subuh" untuk kode yang butuh nilai warna langsung (ikon lucide, ripple, StatusBar).
 * Komponen biasa memakai kelas NativeWind (bg-surface, text-ink, …) dari global.css.
 * Nilai di sini HARUS sama dengan global.css; tes palette.test.ts memastikannya.
 */
export const palette = {
  light: {
    bg: '#EEF1F5',
    surface: '#FFFFFF',
    'surface-2': '#F4F6F9',
    ink: '#17212C',
    muted: '#56636F',
    line: '#D6DDE6',
    accent: '#3552A0',
    'accent-ink': '#FFFFFF',
    'accent-soft': '#E3E9F7',
    dawn: '#94600F',
    'dawn-bar': '#C8861F',
    'dawn-soft': '#F6EBD8',
    warn: '#8F4413',
    'warn-soft': '#FBEADB',
  },
  dark: {
    bg: '#0C1117',
    surface: '#151C25',
    'surface-2': '#1B2430',
    ink: '#E5EAF0',
    muted: '#A0ACBA',
    line: '#2E3A48',
    accent: '#8EA6E6',
    'accent-ink': '#0C1117',
    'accent-soft': '#212E4E',
    dawn: '#E6B566',
    'dawn-bar': '#D79E45',
    'dawn-soft': '#392D19',
    warn: '#EBA572',
    'warn-soft': '#3A2517',
  },
} as const;

export type ColorToken = keyof typeof palette.light;
export type Palette = { [K in ColorToken]: string };
