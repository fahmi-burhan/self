import { router } from 'expo-router';

import { Text, Tile } from '@/components/ui';
import { newsConfig, useNewsDay } from '@/db/news';
import { dayKey } from '@/lib/days';

/** Beranda: rekap berita hari ini (M5b). Disembunyikan bila server belum diatur dan belum ada berita. */
export function NewsTile() {
  const items = useNewsDay(dayKey());
  const configured = Boolean(newsConfig().url);
  if (!items) return null;
  if (items.length === 0 && !configured) return null;
  const rated = items.filter((i) => i.choice).length;
  return (
    <Tile wide onPress={() => router.push('/berita')} accessibilityLabel="Buka rekap berita">
      <Text variant="kicker">Berita pagi</Text>
      {items.length === 0 ? (
        <Text variant="small">Belum ada rekap hari ini. Ketuk untuk mengambil.</Text>
      ) : (
        <>
          <Text weight="semibold" numberOfLines={2}>
            {items[0].title}
          </Text>
          <Text variant="small">
            {items.length} berita · {rated === items.length ? 'semua sudah dinilai' : `${rated} dinilai`}
          </Text>
        </>
      )}
    </Tile>
  );
}
