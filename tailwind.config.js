/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        surface: token('surface'),
        'surface-2': token('surface-2'),
        ink: token('ink'),
        muted: token('muted'),
        line: token('line'),
        accent: token('accent'),
        'accent-ink': token('accent-ink'),
        'accent-soft': token('accent-soft'),
        dawn: token('dawn'),
        'dawn-bar': token('dawn-bar'),
        'dawn-soft': token('dawn-soft'),
        warn: token('warn'),
        'warn-soft': token('warn-soft'),
      },
      // Di Android tiap ketebalan adalah keluarga font tersendiri (nama file .ttf).
      // Nama kelas sengaja bukan "font-bold" dkk. agar tidak bentrok dengan fontWeight bawaan Tailwind.
      fontFamily: {
        jakarta: ['PlusJakartaSans_400Regular'],
        'jakarta-medium': ['PlusJakartaSans_500Medium'],
        'jakarta-semibold': ['PlusJakartaSans_600SemiBold'],
        'jakarta-bold': ['PlusJakartaSans_700Bold'],
        'jakarta-extrabold': ['PlusJakartaSans_800ExtraBold'],
        arab: ['Amiri_400Regular'],
        'arab-bold': ['Amiri_700Bold'],
      },
    },
  },
  plugins: [],
};
