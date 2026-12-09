import { Lock } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { saveJournal, useJournal } from '@/db/journal';
import { useSetting } from '@/db/data';
import { useColors } from '@/theme';

import { Button, Chip, ChipRow, Text, TextArea, Tile, useToast } from './ui';

const PROMPTS = ['Apa yang terjadi hari ini?', 'Apa yang membuatku lalai?', 'Satu faedah hari ini', 'Apa yang patut disyukuri?'];

/** Jurnal satu hari (PRD §5.6): satu entri per hari, pemantik opsional, bisa diisi mundur. */
export function JournalCard({ day }: { day: string }) {
  const c = useColors();
  const toast = useToast();
  const entry = useJournal(day);
  const lockEnabled = useSetting('lockEnabled', true);
  const [body, setBody] = useState('');
  const [prompt, setPrompt] = useState<string | null>(null);

  // Muat ulang isi saat hari atau entri berubah.
  useEffect(() => {
    setBody(entry?.body ?? '');
    setPrompt(entry?.prompt ?? null);
  }, [day, entry?.id, entry?.body, entry?.prompt]);

  const dirty = body.trim() !== (entry?.body ?? '').trim();

  return (
    <Tile wide>
      <View className="flex-row items-center justify-between">
        <Text variant="kicker">Jurnal</Text>
        {lockEnabled ? (
          <View className="flex-row items-center gap-1">
            <Lock size={12} color={c.muted} strokeWidth={2} />
            <Text size={12} tone="muted">
              terkunci sidik jari
            </Text>
          </View>
        ) : null}
      </View>
      <TextArea value={body} onChangeText={setBody} placeholder={prompt ?? PROMPTS[0]} minLines={body ? 5 : 3} />
      <ChipRow>
        {PROMPTS.map((p) => (
          <Chip
            key={p}
            label={p}
            selected={p === prompt}
            onPress={() => {
              setPrompt(p);
              setBody((b) => (b.trim() ? `${b.replace(/\s*$/, '')}\n\n${p}\n` : `${p}\n`));
            }}
          />
        ))}
      </ChipRow>
      <Button
        label={entry ? 'Simpan perubahan' : 'Simpan jurnal'}
        disabled={!dirty || !body.trim()}
        onPress={() => {
          saveJournal(day, body.trim(), prompt);
          toast('Jurnal tersimpan.');
        }}
      />
    </Tile>
  );
}
