import { Text as RNText, type TextProps } from 'react-native';

type Variant = 'body' | 'small' | 'title' | 'kicker' | 'big' | 'arab';
type Weight = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';
type Tone = 'ink' | 'muted' | 'accent' | 'accent-ink' | 'dawn' | 'warn' | 'bg';

const VARIANTS: Record<Variant, { size: number; line: number; weight: Weight; tone: Tone; extra?: string }> = {
  body: { size: 15, line: 22, weight: 'regular', tone: 'ink' },
  small: { size: 13, line: 19, weight: 'regular', tone: 'muted' },
  title: { size: 20, line: 26, weight: 'extrabold', tone: 'ink' },
  // Tanpa letterSpacing: di Android, letterSpacing + font kustom membuat kata terakhir terpotong.
  kicker: { size: 12, line: 16, weight: 'bold', tone: 'muted', extra: 'uppercase' },
  big: { size: 28, line: 32, weight: 'extrabold', tone: 'ink' },
  arab: { size: 18, line: 30, weight: 'regular', tone: 'ink' },
};

// Keluarga font per ketebalan (di Android tiap ketebalan = file .ttf sendiri).
// Sengaja bukan kelas Tailwind "font-bold" dkk. agar tidak bentrok dengan fontWeight bawaan Tailwind.
const FAMILY: Record<Weight, string> = {
  regular: 'font-jakarta',
  medium: 'font-jakarta-medium',
  semibold: 'font-jakarta-semibold',
  bold: 'font-jakarta-bold',
  extrabold: 'font-jakarta-extrabold',
};
const ARAB: Record<Weight, string> = {
  regular: 'font-arab',
  medium: 'font-arab',
  semibold: 'font-arab-bold',
  bold: 'font-arab-bold',
  extrabold: 'font-arab-bold',
};
const TONE: Record<Tone, string> = {
  ink: 'text-ink',
  muted: 'text-muted',
  accent: 'text-accent',
  'accent-ink': 'text-accent-ink',
  dawn: 'text-dawn',
  warn: 'text-warn',
  bg: 'text-bg',
};

type Props = TextProps & {
  variant?: Variant;
  weight?: Weight;
  tone?: Tone;
  /** ukuran huruf (sp); tinggi baris ikut menyesuaikan */
  size?: number;
  /** hanya untuk tata letak (margin, flex, text-center); ukuran/warna/ketebalan lewat prop */
  className?: string;
};

/**
 * Teks dengan font Plus Jakarta Sans (atau Amiri untuk variant "arab", RTL) dan warna token.
 * Ukuran, ketebalan, dan warna diatur lewat prop, bukan className, supaya tidak ada kelas yang bertabrakan.
 */
export function Text({ variant = 'body', weight, tone, size, className = '', style, ...rest }: Props) {
  const v = VARIANTS[variant];
  const w = weight ?? v.weight;
  const family = variant === 'arab' ? ARAB[w] : FAMILY[w];
  const fontSize = size ?? v.size;
  const lineHeight = size ? Math.round(size * 1.4) : v.line;
  return (
    <RNText
      className={`${family} ${TONE[tone ?? v.tone]} ${v.extra ?? ''} ${className}`}
      style={[{ fontSize, lineHeight }, variant === 'arab' ? { writingDirection: 'rtl', textAlign: 'right' } : null, style]}
      {...rest}
    />
  );
}
