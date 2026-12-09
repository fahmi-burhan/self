import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { fonts, useColors } from '@/theme';

import { Text } from './Text';

/**
 * Isian teks berlabel. Fokus: tepi aksen + latar permukaan (tanpa bingkai ganda).
 * Teks Arab di dalam paragraf ditangani otomatis oleh Android (bidi).
 */
export function TextArea({ label, hint, minLines = 3, ...rest }: TextInputProps & { label?: string; hint?: string; minLines?: number }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View className="gap-1">
      {label ? (
        <Text variant="small" weight="semibold" tone="ink">
          {label}
        </Text>
      ) : null}
      <TextInput
        multiline
        textAlignVertical="top"
        placeholderTextColor={c.muted}
        selectionColor={c.accent}
        accessibilityLabel={label}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={{
          minHeight: 24 * minLines + 20,
          fontFamily: fonts.regular,
          fontSize: 15,
          lineHeight: 22,
          color: c.ink,
          borderWidth: focused ? 1.5 : 1,
          borderColor: focused ? c.accent : c.line,
          backgroundColor: focused ? c.surface : c['surface-2'],
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: 10,
        }}
        {...rest}
      />
      {hint ? <Text variant="small">{hint}</Text> : null}
    </View>
  );
}
