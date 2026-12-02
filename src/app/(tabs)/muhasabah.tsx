import { Planned } from '@/components/Planned';
import { Screen } from '@/components/ui';

export default function Muhasabah() {
  return (
    <Screen title="Muhasabah" subtitle="Pekanan, Ahad setelah Isya">
      <Planned milestone="M7" items={['Grid shalat dan heatmap Subuh', 'Layar vs pekan lalu dan baseline', 'Refleksi dan niat pekan depan']} />
    </Screen>
  );
}
