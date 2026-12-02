import { Planned } from '@/components/Planned';
import { Screen } from '@/components/ui';

export default function Keuangan() {
  return (
    <Screen title="Keuangan" subtitle="BSI, wondr by BNI, DANA">
      <Planned milestone="M8" items={['Sampel notifikasi bank mulai direkam di HP']} />
      <Planned milestone="Fase 2" items={['Transaksi otomatis dari notifikasi', 'Antrean "perlu dicek"', 'Ringkasan per bulan Hijriah']} />
    </Screen>
  );
}
