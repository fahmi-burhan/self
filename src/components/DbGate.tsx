import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { db } from '@/db/client';
import { seedIfEmpty } from '@/db/seed';
import { useColors } from '@/theme';

import migrations from '../../drizzle/migrations';
import { Text } from './ui';

/** Jalankan migration dan seed sebelum aplikasi dirender. */
export function DbGate({ children }: { children: ReactNode }) {
  const c = useColors();
  const { success, error } = useMigrations(db, migrations);
  const [seeded, setSeeded] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  useEffect(() => {
    if (!success || seeded) return;
    try {
      seedIfEmpty();
      setSeeded(true);
    } catch (e) {
      setSeedError(e instanceof Error ? e.message : String(e));
    }
  }, [success, seeded]);

  const problem = error?.message ?? seedError;
  if (problem) {
    return (
      <View className="flex-1 justify-center gap-2 bg-bg px-6">
        <Text variant="title">Database gagal disiapkan</Text>
        <Text variant="small">{problem}</Text>
      </View>
    );
  }
  if (!success || !seeded) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color={c.accent} />
      </View>
    );
  }
  return <>{children}</>;
}
