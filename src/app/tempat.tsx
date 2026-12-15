import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, Switch, View } from 'react-native';

import { newDraft, PlaceSheet, type PlaceDraft } from '@/components/PlaceSheet';
import { Button, IconButton, Screen, Text, Tile, useToast } from '@/components/ui';
import { currentPosition, disableLocation, enableLocation, readLocationSetup, usePlaces, type LocationSetup } from '@/db/places';
import { PLACE_KINDS } from '@/lib/places';
import { useColors } from '@/theme';

import UsageMonitor from '../../modules/usage-monitor';

const KIND_LABEL = Object.fromEntries(PLACE_KINDS.map((k) => [k.value, k.label]));

/** Aturan → Lokasi & tempat (PRD §5.12). */
export default function Tempat() {
  const c = useColors();
  const toast = useToast();
  const places = usePlaces();
  const [setup, setSetup] = useState<LocationSetup>(readLocationSetup);
  const [draft, setDraft] = useState<PlaceDraft | null>(null);
  const [locating, setLocating] = useState(false);

  const refresh = useCallback(() => setSetup(readLocationSetup()), []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const toggle = async (on: boolean) => {
    if (!on) {
      disableLocation();
      toast('Lokasi & tempat dimatikan. Data lama tetap ada.');
    } else {
      const r = await enableLocation();
      if (r === 'tanpa-akurat') toast('Izin lokasi akurat belum diberikan.');
      if (r === 'tanpa-latar') toast('Pilih "Izinkan sepanjang waktu" agar tercatat saat aplikasi tertutup.');
    }
    setTimeout(refresh, 800);
  };

  const markHere = async () => {
    setLocating(true);
    const pos = await currentPosition();
    setLocating(false);
    if (!pos) return toast('Lokasi belum didapat. Pastikan lokasi HP menyala, lalu coba lagi.');
    setDraft(newDraft(pos));
  };

  const missingBackground = setup.enabled && setup.fine && !setup.background;

  return (
    <Screen title="Lokasi & tempat" subtitle="Tempat yang kamu singgahi" withTabBar={false} left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}>
      <Tile wide>
        <View className="min-h-[52px] flex-row items-center gap-3">
          <View className="flex-1">
            <Text>Catat tempat & persinggahan</Text>
            <Text variant="small">
              {!setup.enabled
                ? 'Mati'
                : missingBackground
                  ? 'Butuh izin "Izinkan sepanjang waktu"'
                  : setup.tracking
                    ? 'Berjalan bersama pemantau'
                    : 'Nyala, menunggu pemantau'}
            </Text>
          </View>
          <Switch
            value={setup.enabled}
            onValueChange={toggle}
            accessibilityLabel="Catat tempat dan persinggahan"
            trackColor={{ false: c.line, true: c.accent }}
            thumbColor={c.surface}
          />
        </View>
        {missingBackground ? <Button label="Buka pengaturan izin lokasi" kind="ghost" onPress={() => UsageMonitor.openAppSettings()} /> : null}
        <Text variant="small">
          Lokasi diambil tiap 5 menit bila kamu pindah lebih dari 100 m, saat layar dinyalakan, dan dari lokasi yang diminta aplikasi lain. Tidak ada peta. Titik mentah
          disimpan 14 hari, lalu hanya ringkasan persinggahannya. Semua data tinggal di HP dan tidak pernah dikirim ke server.
        </Text>
      </Tile>

      <Tile wide>
        <Text variant="kicker">Tempat ditandai</Text>
        {places.length === 0 ? <Text variant="small">Belum ada. Saat berada di suatu tempat, ketuk Tandai tempat ini.</Text> : null}
        {places.map((p, i) => (
          <Pressable
            key={p.id}
            onPress={() => setDraft({ id: p.id, name: p.name, kind: p.kind, radius: p.radius, lat: p.lat, lng: p.lng })}
            accessibilityRole="button"
            accessibilityLabel={`Ubah ${p.name}`}
            android_ripple={{ color: c.line }}
            className={`min-h-[56px] flex-row items-center gap-3 overflow-hidden py-1.5 ${i > 0 ? 'border-t border-line' : ''}`}>
            <MapPin size={18} color={p.kind === 'masjid' ? c.accent : c.muted} strokeWidth={1.8} />
            <View className="flex-1">
              <Text weight="semibold" numberOfLines={1}>
                {p.name}
              </Text>
              <Text variant="small">
                {KIND_LABEL[p.kind]} · radius {p.radius} m
              </Text>
            </View>
            <ChevronRight size={18} color={c.muted} strokeWidth={1.8} />
          </Pressable>
        ))}
      </Tile>
      <Button label={locating ? 'Mengambil lokasi…' : 'Tandai tempat ini'} onPress={markHere} disabled={locating || !setup.fine} />
      {!setup.fine ? <Text variant="small">Nyalakan Catat tempat & persinggahan dulu agar lokasi akurat bisa diambil.</Text> : null}

      <PlaceSheet draft={draft} places={places} onClose={() => setDraft(null)} />
    </Screen>
  );
}
