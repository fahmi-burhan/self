import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useMonitorSync } from '@/db/monitor';

import UsageMonitor, { type MonitorStatus } from '../../modules/usage-monitor';

/** Tanpa tampilan: menyedot antrean pemantau ke database selama aplikasi terbuka. */
export function MonitorSync() {
  useMonitorSync();
  return null;
}

/** Status pemantau dari Kotlin, diperbarui tiap 15 detik dan saat aplikasi kembali ke depan. */
export function useMonitorStatus(): MonitorStatus & { usageAccess: boolean } {
  const read = () => ({ ...UsageMonitor.getStatus(), usageAccess: UsageMonitor.hasUsageAccess() });
  const [status, setStatus] = useState(read);
  useEffect(() => {
    const id = setInterval(() => setStatus(read()), 15_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setStatus(read()));
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  return status;
}
