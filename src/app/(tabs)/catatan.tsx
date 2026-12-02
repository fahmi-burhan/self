import { Planned } from '@/components/Planned';
import { Screen } from '@/components/ui';

export default function Catatan() {
  return (
    <Screen title="Catatan" subtitle="Linimasa harian dan jurnal">
      <Planned milestone="M3" items={['Pilih hari, termasuk mundur', 'Garis hari 24 jam', 'Linimasa dari database']} />
      <Planned milestone="M7" items={['Jurnal harian dengan pemantik opsional']} />
    </Screen>
  );
}
