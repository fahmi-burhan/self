import { requireNativeModule } from 'expo';

export type MonitorStatus = {
  running: boolean;
  enabled: boolean;
  observation: boolean;
  /** epoch ms tick terakhir; 0 bila belum pernah */
  lastTick: number;
  /** nama aplikasi yang sedang di depan (punya aturan), atau null */
  currentApp: string | null;
  /** package aplikasi itu, atau null */
  currentPkg: string | null;
  currentIntent: 'belajar' | 'hiburan' | 'lainnya' | null;
  currentPip: boolean;
  /** epoch ms awal sesi yang sedang berjalan */
  since: number;
  /** epoch ms awal jeda (aplikasi ditutup, belum 3 menit); 0 bila tidak jeda */
  pausedAt: number;
};

export type SoundChannel = { id: string; name: string; sound: string; vibrate: boolean; enabled: boolean };

export type NewsConfig = { url: string; token: string; enabled: boolean };

export type LocationStatus = {
  /** fitur Lokasi & tempat dinyalakan di Aturan */
  enabled: boolean;
  /** izin lokasi akurat */
  fine: boolean;
  /** izin "Izinkan sepanjang waktu" */
  background: boolean;
  /** pelacak sedang berjalan di service pemantau */
  tracking: boolean;
};

export type MonitorRule = { package: string; label: string; mode: 'niat' | 'hiburan' | 'catat'; limitSec: number };

type UsageMonitorNative = {
  hasUsageAccess(): boolean;
  openUsageAccessSettings(): void;
  isIgnoringBatteryOptimizations(): boolean;
  openAppSettings(): void;
  /** rulesJson = JSON.stringify(MonitorRule[]) */
  setConfig(rulesJson: string, observation: boolean): void;
  /** json = JSON.stringify({day, prayer, label, at}[]) */
  setPrayerSchedule(json: string, enabled: boolean): void;
  canScheduleExactAlarms(): boolean;
  /** Tutup notifikasi waktu shalat itu (sudah dicatat di aplikasi). */
  cancelPrayerNotification(prayer: string): void;
  /** json = JSON.stringify({[day]: {prayers: string[], sleep: boolean}}) — yang sudah tercatat, 3 hari terakhir */
  setLoggedState(json: string): void;
  /** Kanal notifikasi yang berbunyi: nama, bunyi yang dipakai, getar. */
  getSoundChannels(): SoundChannel[];
  /** Buka pengaturan Android satu kanal (pilih bunyi bawaan dan getar). */
  openChannelSettings(id: string): void;
  /** json = JSON.stringify({day, at, reason}[]) — pengingat puasa sunnah */
  setReminders(json: string, enabled: boolean): void;
  /** json = JSON.stringify({at, kind: 'jurnal'|'muhasabah', title, text, route}[]) */
  setDailyReminders(json: string): void;
  /** Lokasi kasar (~1 km); null bila izin belum ada atau tidak tersedia. */
  getCoarseLocation(): Promise<{ lat: number; lng: number; time: number } | null>;
  /** Lokasi & tempat nyala/mati; service pemantau dimulai ulang. */
  setLocationEnabled(on: boolean): void;
  getLocationStatus(): LocationStatus;
  /** json = JSON.stringify({kind, lat, lng, radius}[]) — untuk saran masjid di notifikasi shalat */
  setPlaces(json: string): void;
  /** Lokasi akurat sekarang (Android 11+); null bila izin belum ada atau gagal. */
  getPreciseLocation(): Promise<{ lat: number; lng: number; acc: number; time: number } | null>;
  /** Rekap berita (M5b): alamat server, token, dan alarm 06.30. */
  setNewsConfig(url: string, token: string, enabled: boolean): void;
  getNewsConfig(): NewsConfig;
  cancelNewsNotification(): void;
  /** true bila berhasil (Android 13+ dan activity tersedia). */
  setRecentsPreviewHidden(hidden: boolean): boolean;
  hasNotificationAccess(): boolean;
  openNotificationAccessSettings(): void;
  setNotifReaderEnabled(enabled: boolean): void;
  start(): void;
  stop(): void;
  getStatus(): MonitorStatus;
  /** Ambil dan kosongkan antrean kejadian (satu JSON per baris). */
  drainEvents(): string[];
  /** baris log terbaru lebih dulu */
  getLog(limit: number): string[];
  clearLog(): void;
};

export default requireNativeModule<UsageMonitorNative>('UsageMonitor');
