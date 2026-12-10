import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { fonts, useColors } from '@/theme';

import { Text } from './Text';

/**
 * Isian satu baris berlabel. Fokus: tepi aksen 1,5 dp + latar permukaan (tanpa bingkai ganda).
 * Galat: tepi warna warn + pesan di bawah; pemanggil menghapus galat begitu isian diubah.
 */
export function TextField({
  label,
  hint,
  error,
  onFocus,
  onBlur,
  ...rest
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  const border = error ? c.warn : focused ? c.accent : c.line;
  return (
    <View className="gap-1">
      <Text variant="small" weight="semibold" tone="ink">
        {label}
      </Text>
      <TextInput
        placeholderTextColor={c.muted}
        selectionColor={c.accent}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        {...rest}
        style={{
          minHeight: 48,
          fontFamily: fonts.regular,
          fontSize: 15,
          color: c.ink,
          borderWidth: focused || error ? 1.5 : 1,
          borderColor: border,
          backgroundColor: focused ? c.surface : c['surface-2'],
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 10,
        }}
      />
      {error ? (
        <Text variant="small" tone="warn">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small">{hint}</Text>
      ) : null}
    </View>
  );
}
