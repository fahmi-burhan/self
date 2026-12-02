import { requireNativeModule } from 'expo';

export type MonitorStatus = {
  running: boolean;
  enabled: boolean;
  thresholdSec: number;
  /** epoch ms tick terakhir; 0 bila belum pernah */
  lastTick: number;
  /** nama aplikasi target yang sedang di depan, atau null */
  currentApp: string | null;
  /** epoch ms awal sesi aplikasi yang sedang di depan */
  since: number;
};

type UsageMonitorNative = {
  hasUsageAccess(): boolean;
  openUsageAccessSettings(): void;
  isIgnoringBatteryOptimizations(): boolean;
  openAppSettings(): void;
  start(thresholdSec: number): void;
  stop(): void;
  getStatus(): MonitorStatus;
  /** baris log terbaru lebih dulu */
  getLog(limit: number): string[];
  clearLog(): void;
};

export default requireNativeModule<UsageMonitorNative>('UsageMonitor');
