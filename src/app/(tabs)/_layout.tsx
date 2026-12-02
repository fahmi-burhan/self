import { Tabs } from 'expo-router/js-tabs';

import { FloatingTabBar } from '@/components/nav/FloatingTabBar';
import { useColors } from '@/theme';

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="catatan" />
      <Tabs.Screen name="rencana" />
      <Tabs.Screen name="keuangan" />
      <Tabs.Screen name="muhasabah" />
    </Tabs>
  );
}
