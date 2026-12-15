import * as LocalAuthentication from 'expo-local-authentication';
import { Fingerprint } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';

import { useSetting } from '@/db/data';
import { useColors } from '@/theme';

import UsageMonitor from '../../modules/usage-monitor';

import { Button, Text } from './ui';

/** Setelah di latar belakang lebih lama dari ini, aplikasi dikunci lagi. */
const RELOCK_AFTER_MS = 60_000;

/**
 * Kunci aplikasi dengan sidik jari / PIN perangkat (PRD §5.10), aktif sejak awal.
 * Isi aplikasi tidak dirender sama sekali sebelum terbuka.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const c = useColors();
  const enabled = useSetting('lockEnabled', true);

  // Pratinjau di recent apps disamarkan selama kunci aktif.
  useEffect(() => {
    try {
      UsageMonitor.setRecentsPreviewHidden(enabled);
    } catch {}
  }, [enabled]);
  const [unlocked, setUnlocked] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pending = useRef(false);
  const attempt = useRef(0);
  const backgroundAt = useRef<number | null>(null);
  const unlockedRef = useRef(false);
  useEffect(() => {
    unlockedRef.current = unlocked;
  }, [unlocked]);

  const unlock = useCallback(async () => {
    // Permintaan sebelumnya bisa tertahan tanpa pernah tampil (mis. aplikasi dibuka saat layar HP
    // masih terkunci). Batalkan dulu, jangan abaikan ketukan.
    if (pending.current) await LocalAuthentication.cancelAuthenticate().catch(() => {});
    const mine = ++attempt.current;
    pending.current = true;
    try {
      const [hasHardware, enrolled] = await Promise.all([
        LocalAuthentication.hasHardwareAsync(),
        LocalAuthentication.isEnrolledAsync(),
      ]);
      if (!hasHardware || !enrolled) {
        // Tanpa sidik jari terdaftar, PIN/pola perangkat tetap dipakai lewat fallback.
        setMessage('Sidik jari belum terdaftar di HP; memakai PIN atau pola perangkat.');
      }
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Buka self',
        promptSubtitle: 'Data muhasabahmu terkunci',
        cancelLabel: 'Batal',
        disableDeviceFallback: false,
      });
      if (mine !== attempt.current) return; // sudah digantikan permintaan yang lebih baru
      if (result.success) {
        setUnlocked(true);
        setMessage(null);
      } else if (result.error !== 'user_cancel' && result.error !== 'system_cancel' && result.error !== 'app_cancel') {
        setMessage('Belum berhasil membuka. Coba lagi.');
      }
    } finally {
      if (mine === attempt.current) pending.current = false;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    // Minta sidik jari hanya saat aplikasi benar-benar tampil di layar.
    if (!unlockedRef.current && AppState.currentState === 'active') unlock();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') backgroundAt.current = Date.now();
      if (s === 'active') {
        if (backgroundAt.current && Date.now() - backgroundAt.current > RELOCK_AFTER_MS) {
          setUnlocked(false);
          unlock();
        } else if (!unlockedRef.current && !pending.current) {
          unlock();
        }
        backgroundAt.current = null;
      }
    });
    return () => sub.remove();
  }, [unlock, enabled]);

  if (!enabled || unlocked) return <>{children}</>;

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-bg px-8">
      <Fingerprint size={44} color={c.accent} strokeWidth={1.6} />
      <Text variant="title">self terkunci</Text>
      {message ? <Text variant="small" className="text-center">{message}</Text> : null}
      <View className="w-full">
        <Button label="Buka kunci" onPress={unlock} />
      </View>
    </View>
  );
}
