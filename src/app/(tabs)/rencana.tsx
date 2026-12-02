import { Planned } from '@/components/Planned';
import { Screen } from '@/components/ui';

export default function Rencana() {
  return (
    <Screen title="Rencana" subtitle="Pekan, bulan Hijriah, tahun mulai 1 Syawal">
      <Planned milestone="Fase 3" items={['Target terhubung ke data', 'Rencana vs kenyataan, tanpa nilai', 'Catatan bacaan kitab']} />
    </Screen>
  );
}
