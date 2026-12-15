import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, IconButton, Screen, Text, TextArea, Tile, useToast } from '@/components/ui';
import { WeekPlacesTile } from '@/components/WeekPlacesTile';
import { saveReflection, useJournalsBetween, useReflection, useWeekData } from '@/db/journal';
import { addDays, dayKey, formatDuration } from '@/lib/days';
import { PRAYER_LABEL, PRAYERS } from '@/lib/prayer';
import { averageClock, prayerGrid, subuhHeatmap, weekDays, weekStart, type PrayerStatus } from '@/lib/week';
import { useColors } from '@/theme';

const DAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Ahd'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const dateLabel = (day: string) => {
  const [, m, d] = day.split('-').map(Number);
  return `${d} ${MONTH_SHORT[m - 1]}`;
};

/** Simbol status shalat (bentuk + warna, tidak hanya warna). */
function Mark({ status }: { status: PrayerStatus }) {
  const c = useColors();
  if (status === 'mj') return <View className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: c.accent }} />;
  if (status === 'j') return <View className="h-3.5 w-3.5 rounded-full border-[2.5px]" style={{ borderColor: c.accent }} />;
  if (status === 's') return <View className="h-2 w-2 rounded-full" style={{ backgroundColor: c.muted }} />;
  if (status === '?') return <View className="h-2.5 w-2.5 rounded-full border-[1.5px]" style={{ borderColor: c.muted }} />;
  if (status === 'x') return <View className="h-0.5 w-2.5" style={{ backgroundColor: c.muted, opacity: 0.5 }} />;
  return <View className="h-1 w-1 rounded-full" style={{ backgroundColor: c.line }} />;
}

const HEAT_OPACITY: Record<PrayerStatus, number> = { mj: 1, j: 0.55, s: 0.25, '?': 0.25, x: 0, nanti: 0 };

export default function Muhasabah() {
  const c = useColors();
  const toast = useToast();
  const today = dayKey();
  const current = weekStart(today);
  const [start, setStart] = useState(current);
  const end = addDays(start, 6);
  const isCurrent = start === current;

  const data = useWeekData(start);
  const journals = useJournalsBetween(start, end);
  const saved = useReflection(start);
  const [gratitude, setGratitude] = useState('');
  const [improve, setImprove] = useState('');
  const [intention, setIntention] = useState('');

  useEffect(() => {
    setGratitude(saved?.gratitude ?? '');
    setImprove(saved?.improve ?? '');
    setIntention(saved?.intention ?? '');
  }, [start, saved?.id, saved?.updatedAt]);

  const grid = prayerGrid(start, today, data.prayers.filter((p) => p.day >= start && p.day <= end));
  const heat = subuhHeatmap(addDays(start, 6) < today ? end : today, data.prayers);

  // Layar per aplikasi: pekan ini vs pekan lalu vs baseline (menit per hari × 7)
  const { from, to, prevFrom } = data.range;
  const byApp: Record<string, { now: number; prev: number; hiburan: number; belajar: number }> = {};
  for (const s of data.sessions) {
    const row = (byApp[s.label] ??= { now: 0, prev: 0, hiburan: 0, belajar: 0 });
    const inNow = Math.max(0, Math.min(s.endAt, to) - Math.max(s.startAt, from));
    const inPrev = Math.max(0, Math.min(s.endAt, from) - Math.max(s.startAt, prevFrom));
    row.now += inNow;
    row.prev += inPrev;
    if (s.intent === 'hiburan') row.hiburan += inNow;
    if (s.intent === 'belajar') row.belajar += inNow;
  }
  const baseline = data.baseline ? (JSON.parse(data.baseline.data) as { perApp: Record<string, number> }) : null;
  const apps = Object.entries(byApp).sort((a, b) => b[1].now - a[1].now);
  const maxMs = Math.max(1, ...apps.map(([, v]) => Math.max(v.now, v.prev)));

  const nights = data.sleeps.filter((s) => s.kind === 'malam');
  const naps = data.sleeps.filter((s) => s.kind === 'pagi').length;
  const avgDur = nights.length ? nights.reduce((a, s) => a + (s.endAt - s.startAt), 0) / nights.length : 0;

  return (
    <Screen title="Muhasabah" subtitle={`Senin ${dateLabel(start)} – Ahad ${dateLabel(end)}`}>
      <View className="flex-row items-center gap-2">
        <IconButton icon={ChevronLeft} label="Pekan sebelumnya" onPress={() => setStart(addDays(start, -7))} />
        <View className="flex-1 items-center">
          <Text variant="small" className="text-center">
            {isCurrent ? 'Pekan ini · ringkasan sementara sampai Ahad malam' : 'Pekan yang sudah lewat'}
          </Text>
        </View>
        {isCurrent ? <View className="h-12 w-12" /> : <IconButton icon={ChevronRight} label="Pekan berikutnya" onPress={() => setStart(addDays(start, 7))} />}
      </View>

      <Tile wide>
        <Text variant="kicker">Shalat</Text>
        <View className="flex-row">
          <View className="w-16" />
          {DAY_SHORT.map((d) => (
            <Text key={d} size={11} tone="muted" className="flex-1 text-center">
              {d}
            </Text>
          ))}
        </View>
        {PRAYERS.map((p) => (
          <View key={p} className="h-7 flex-row items-center">
            <Text size={12} weight="semibold" className="w-16">
              {PRAYER_LABEL[p]}
            </Text>
            {grid[p].map((st, i) => (
              <View key={i} className="flex-1 items-center justify-center" accessibilityLabel={`${PRAYER_LABEL[p]} ${DAY_SHORT[i]}: ${st}`}>
                <Mark status={st} />
              </View>
            ))}
          </View>
        ))}
        <View className="flex-row flex-wrap gap-x-3 gap-y-1">
          {(
            [
              ['mj', 'Masjid · jamaah'],
              ['j', 'Jamaah'],
              ['s', 'Sendiri'],
              ['?', 'Tempat kosong'],
              ['x', 'Tidak tercatat'],
            ] as const
          ).map(([k, l]) => (
            <View key={k} className="flex-row items-center gap-1.5">
              <Mark status={k} />
              <Text size={12} tone="muted">
                {l} {grid.counts[k]}
              </Text>
            </View>
          ))}
        </View>
      </Tile>

      <Tile wide>
        <Text variant="kicker">Subuh · 12 pekan</Text>
        <View className="flex-row gap-[3px]">
          {Array.from({ length: 12 }, (_, w) => (
            <View key={w} className="flex-1 gap-[3px]">
              {heat.slice(w * 7, w * 7 + 7).map((cell) => (
                <View
                  key={cell.day}
                  className="aspect-square rounded-[3px]"
                  style={
                    cell.status === 'nanti'
                      ? { borderWidth: 1, borderStyle: 'dashed', borderColor: c.line }
                      : { backgroundColor: cell.status === 'x' ? c.line : c.accent, opacity: cell.status === 'x' ? 1 : HEAT_OPACITY[cell.status] }
                  }
                />
              ))}
            </View>
          ))}
        </View>
        <Text variant="small">Satu kolom = satu pekan (Senin di atas). Pekat = masjid · jamaah, abu = tidak tercatat.</Text>
      </Tile>

      <Tile wide>
        <Text variant="kicker">Layar</Text>
        {apps.length === 0 ? (
          <Text variant="small">Belum ada sesi tercatat pekan ini.</Text>
        ) : (
          apps.map(([label, v]) => (
            <View key={label} className="gap-1">
              <View className="flex-row items-baseline justify-between">
                <Text weight="bold">{label}</Text>
                <Text variant="small">{formatDuration(v.now)}</Text>
              </View>
              <View className="h-2 rounded-full bg-surface-2">
                <View className="absolute bottom-0 left-0 top-0 rounded-full" style={{ width: `${(v.now / maxMs) * 100}%`, backgroundColor: c['dawn-bar'] }} />
                <View className="absolute -top-1 h-4 w-0.5" style={{ left: `${(v.prev / maxMs) * 100}%`, backgroundColor: c.ink, opacity: 0.6 }} />
              </View>
              <Text variant="small">
                hiburan {formatDuration(v.hiburan)} · belajar {formatDuration(v.belajar)} · pekan lalu {formatDuration(v.prev)}
                {baseline?.perApp[label] !== undefined ? ` · baseline ${formatDuration(baseline.perApp[label] * 7 * 60_000)}` : ''}
              </Text>
            </View>
          ))
        )}
        <Text variant="small">Garis tipis = pekan lalu.</Text>
      </Tile>

      <Tile wide>
        <Text variant="kicker">Tidur</Text>
        <View className="flex-row flex-wrap gap-2">
          {[
            [averageClock(nights.map((s) => s.startAt)) ?? '—', 'rata-rata tidur'],
            [averageClock(nights.map((s) => s.endAt)) ?? '—', 'rata-rata bangun'],
            [nights.length ? formatDuration(avgDur) : '—', 'rata-rata durasi'],
            [`${naps}×`, 'tidur pagi'],
          ].map(([v, l]) => (
            <View key={l} className="min-w-[45%] flex-1 gap-0.5 rounded-xl bg-surface-2 p-2.5">
              <Text weight="extrabold" size={17}>
                {v}
              </Text>
              <Text size={12} tone="muted">
                {l}
              </Text>
            </View>
          ))}
        </View>
      </Tile>

      <WeekPlacesTile start={start} prayersAtMosque={data.prayers.filter((p) => p.day >= start && p.day <= end && p.place === 'masjid').length} />

      {journals.length ? (
        <Tile wide>
          <Text variant="kicker">Dari jurnal pekan ini</Text>
          {journals.map((j) => {
            const i = weekDays(start).indexOf(j.day);
            return (
              <View key={j.id} className="gap-0.5 border-l-2 border-line pl-2.5">
                <Text size={12} weight="bold" tone="muted">
                  {DAY_SHORT[i] ?? ''} {dateLabel(j.day)}
                </Text>
                <Text size={14}>{j.body.length > 140 ? `${j.body.slice(0, 140)}…` : j.body}</Text>
              </View>
            );
          })}
        </Tile>
      ) : null}

      <Tile wide>
        <Text variant="kicker">Refleksi</Text>
        <TextArea label="Apa yang patut disyukuri pekan ini?" value={gratitude} onChangeText={setGratitude} placeholder="Boleh dilewati" minLines={2} />
        <TextArea label="Apa yang perlu diperbaiki?" value={improve} onChangeText={setImprove} placeholder="Boleh dilewati" minLines={2} />
        <TextArea
          label="Satu niat untuk pekan depan"
          hint="Tampil di Beranda sepanjang pekan depan."
          value={intention}
          onChangeText={setIntention}
          placeholder="Misalnya: HP di luar kamar setelah Isya"
          minLines={2}
        />
        <Button
          label={saved ? 'Simpan perubahan' : 'Simpan muhasabah'}
          onPress={() => {
            saveReflection(start, { gratitude: gratitude.trim(), improve: improve.trim(), intention: intention.trim() });
            toast('Muhasabah tersimpan.');
          }}
        />
      </Tile>
    </Screen>
  );
}
