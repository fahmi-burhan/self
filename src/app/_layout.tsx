import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Kerangka sementara M0. Navigasi 5 tab dibangun di M2.
export default function RootLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
