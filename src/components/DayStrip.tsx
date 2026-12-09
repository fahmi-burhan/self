import { View } from 'react-native';

import { dayBounds } from '@/lib/days';
import type { TimelineItem, TimelineKind } from '@/lib/timeline';
import { useColors, type Palette } from '@/theme';

import { Text } from './ui';

const color = (kind: TimelineKind, c: Palette) =>
  ({ shalat: c.accent, tidur: c.ink, app: c['dawn-bar'], habit: c.accent + '66', gap: c.warn + '59' })[kind];

/** Garis hari 24 jam (unsur Ubin): setiap catatan jadi segmen sesuai jam dan warnanya. */
export function DayStrip({ day, items, now }: { day: string; items: TimelineItem[]; now?: number }) {
  const c = useColors();
  const [start, end] = dayBounds(day);
  const pct = (t: number) => `${((t - start) / (end - start)) * 100}%` as const;
  const showNow = now !== undefined && now >= start && now < end;

  return (
    <View className="gap-1" accessibilityLabel={`Garis hari: ${items.length} catatan`}>
      <View className="h-[22px] overflow-hidden rounded-[7px] bg-surface-2">
        {items.map((it) => (
          <View
            key={`${it.source}-${it.id}`}
            className="absolute bottom-0 top-0 rounded-[2px]"
            style={{
              left: pct(it.segment.start),
              width: `${Math.max(((it.segment.end - it.segment.start) / (end - start)) * 100, 0.6)}%`,
              backgroundColor: color(it.kind, c),
            }}
          />
        ))}
        {showNow ? <View className="absolute -bottom-0.5 -top-0.5 w-0.5" style={{ left: pct(now), backgroundColor: c.warn }} /> : null}
      </View>
      <View className="flex-row justify-between">
        {['00', '06', '12', '18', '24'].map((h) => (
          <Text key={h} size={11} tone="muted">
            {h}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function KindDot({ kind }: { kind: TimelineKind }) {
  const c = useColors();
  return <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color(kind, c) }} />;
}
