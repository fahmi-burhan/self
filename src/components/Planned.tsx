import { Text, Tile } from './ui';

/** Penanda isi layar yang belum dibangun, beserta milestone-nya. */
export function Planned({ milestone, items }: { milestone: string; items: string[] }) {
  return (
    <Tile wide>
      <Text variant="kicker">Dibangun di {milestone}</Text>
      {items.map((i) => (
        <Text key={i} variant="small">
          · {i}
        </Text>
      ))}
    </Tile>
  );
}
