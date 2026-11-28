import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Warna sementara dari mockup "biru subuh". Token tema lengkap dibuat di M2.
const palette = {
  light: { bg: '#EEF1F5', ink: '#17212C', muted: '#56636F', accent: '#3552A0' },
  dark: { bg: '#0C1117', ink: '#E5EAF0', muted: '#A0ACBA', accent: '#8EA6E6' },
};

export default function HomeScreen() {
  const c = palette[useColorScheme() === 'dark' ? 'dark' : 'light'];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.bg }]}>
      <View style={styles.center}>
        <Text style={[styles.title, { color: c.ink }]}>Halo, self</Text>
        <Text style={[styles.sub, { color: c.muted }]}>M0 · development build pertama</Text>
        <Text style={[styles.hint, { color: c.accent }]}>Ubah teks ini di src/app/index.tsx</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 24 },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  sub: { fontSize: 15 },
  hint: { fontSize: 14, fontWeight: '600', marginTop: 16 },
});
