/**
 * Yang belum tercatat pada satu hari: shalat maktubah dan tidur malam (PRD §5.4–5.5).
 * Dipakai ubin "Kemarin belum tercatat" di Beranda; aturan yang sama dijalankan di Kotlin
 * (DailyReminder, kind "gap") untuk notifikasi pagi.
 */
import { PRAYER_LABEL, PRAYERS, type Prayer } from './prayer';

export type SleepState = 'kosong' | 'perkiraan' | null;
export type DayGaps = { prayers: Prayer[]; sleep: SleepState };

/** `night` = tidur malam yang berakhir di hari itu (null bila tidak ada). */
export function dayGaps(loggedPrayers: readonly string[], night: { source: string } | null): DayGaps {
  const prayers = PRAYERS.filter((p) => !loggedPrayers.includes(p));
  const sleep: SleepState = !night ? 'kosong' : night.source === 'estimasi' ? 'perkiraan' : null;
  return { prayers, sleep };
}

export const hasGaps = (g: DayGaps) => g.prayers.length > 0 || g.sleep !== null;

/** Teks singkat, mis. "Dzuhur, Ashar · tidur (perkiraan belum dikonfirmasi)". */
export function gapText(g: DayGaps): string {
  const parts: string[] = [];
  if (g.prayers.length === PRAYERS.length) parts.push('kelima shalat');
  else if (g.prayers.length > 0) parts.push(g.prayers.map((p) => PRAYER_LABEL[p]).join(', '));
  if (g.sleep === 'kosong') parts.push('tidur malam');
  if (g.sleep === 'perkiraan') parts.push('tidur (perkiraan belum dikonfirmasi)');
  return parts.join(' · ');
}
