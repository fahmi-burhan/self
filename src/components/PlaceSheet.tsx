import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, ChipRow, Sheet, Text, TextField, useToast } from '@/components/ui';
import { addPlace, deletePlace, mergePlace, updatePlace } from '@/db/places';
import { DEFAULT_PLACE_RADIUS_M, PLACE_KINDS, type PlaceKind, type PlaceRef } from '@/lib/places';

const RADII = [50, 75, 100, 150, 250];

export type PlaceDraft = {
  /** kosong = tempat baru */
  id?: string;
  name: string;
  kind: PlaceKind;
  radius: number;
  lat: number;
  lng: number;
  /** akurasi titik saat ditandai (m), untuk keterangan saja */
  acc?: number;
};

export function newDraft(pos: { lat: number; lng: number; acc?: number }): PlaceDraft {
  return { name: '', kind: 'lain', radius: DEFAULT_PLACE_RADIUS_M, lat: pos.lat, lng: pos.lng, acc: pos.acc };
}

/** Beri nama / ubah tempat. Untuk tempat yang sudah ada: gabungkan ke tempat lain atau hapus. */
export function PlaceSheet({ draft, places, onClose }: { draft: PlaceDraft | null; places: PlaceRef[]; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<PlaceKind>('lain');
  const [radius, setRadius] = useState(DEFAULT_PLACE_RADIUS_M);
  const [error, setError] = useState<string | undefined>();
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    if (!draft) return;
    setName(draft.name);
    setKind(draft.kind);
    setRadius(draft.radius);
    setError(undefined);
    setMerging(false);
  }, [draft]);

  const save = () => {
    if (!draft) return;
    const n = name.trim();
    if (!n) return setError('Beri nama tempat ini.');
    if (draft.id) updatePlace(draft.id, { name: n, kind, radius });
    else addPlace({ name: n, kind, radius, lat: draft.lat, lng: draft.lng });
    toast(draft.id ? `${n} diperbarui.` : `${n} ditandai.`);
    onClose();
  };

  const others = places.filter((p) => p.id !== draft?.id);

  return (
    <Sheet visible={draft !== null} onClose={onClose} title={draft?.id ? 'Ubah tempat' : 'Tandai tempat'}>
      <TextField
        label="Nama"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(undefined);
        }}
        placeholder="mis. Masjid Al-Ikhlas, Rumah, Kantor"
        error={error}
        maxLength={60}
      />
      <Text variant="small" weight="semibold" tone="ink">
        Jenis
      </Text>
      <ChipRow>
        {PLACE_KINDS.map((k) => (
          <Chip key={k.value} label={k.label} selected={kind === k.value} onPress={() => setKind(k.value)} />
        ))}
      </ChipRow>
      <Text variant="small" weight="semibold" tone="ink">
        Radius
      </Text>
      <ChipRow>
        {RADII.map((r) => (
          <Chip key={r} label={`${r} m`} selected={radius === r} onPress={() => setRadius(r)} />
        ))}
      </ChipRow>
      <Text variant="small">
        {draft?.acc !== undefined ? `Akurasi titik saat ini ±${Math.round(draft.acc)} m. ` : ''}
        Kamu dianggap berada di tempat ini bila masuk radiusnya.
        {kind === 'masjid' ? ' Saat waktu shalat, notifikasi menawarkan "Masjid · jamaah" sekali ketuk bila kamu di sini.' : ''}
      </Text>
      <Button label="Simpan" onPress={save} />

      {draft?.id ? (
        merging ? (
          <View className="gap-2">
            <Text variant="small">Gabungkan ke tempat mana? Persinggahan lama ikut pindah, lalu tempat ini dihapus.</Text>
            {others.length === 0 ? <Text variant="small">Belum ada tempat lain.</Text> : null}
            <ChipRow>
              {others.map((p) => (
                <Chip
                  key={p.id}
                  label={p.name}
                  onPress={() => {
                    mergePlace(draft.id!, p.id);
                    toast(`Digabung ke ${p.name}.`);
                    onClose();
                  }}
                />
              ))}
            </ChipRow>
            <Button label="Batal" kind="ghost" onPress={() => setMerging(false)} />
          </View>
        ) : (
          <View className="gap-2">
            <Button label="Gabungkan ke tempat lain" kind="ghost" onPress={() => setMerging(true)} />
            <Button
              label="Hapus tempat ini"
              kind="ghost"
              onPress={() => {
                deletePlace(draft.id!);
                toast(`${draft.name} dihapus.`);
                onClose();
              }}
            />
          </View>
        )
      ) : (
        <Button label="Batal" kind="ghost" onPress={onClose} />
      )}
    </Sheet>
  );
}
