import '../../global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { LockGate } from '@/components/LockGate';
import { ToastProvider } from '@/components/ui';
import { useColors } from '@/theme';

export default function RootLayout() {
  const c = useColors();
  return (
    <>
      <StatusBar style="auto" />
      <LockGate>
        <ToastProvider>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
        </ToastProvider>
      </LockGate>
    </>
  );
}
