import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ExternalLink, RefreshCw, Settings2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Switch, View } from 'react-native';

import { Button, Chip, ChipRow, IconButton, Screen, Text, TextField, Tile, useToast } from '@/components/ui';
import { fetchDigest, flushFeedback, newsConfig, rateNews, useNewsDay, useNewsDays, type NewsRow } from '@/db/news';
import { dayKey, shortDay } from '@/lib/days';
import { NEWS_CHOICES, NEWS_REASONS, normalizeServerUrl, type NewsChoice } from '@/lib/news';
import { useColors } from '@/theme';

import UsageMonitor from '../../modules/usage-monitor';

const CATEGORY_LABEL = { nasional: 'Nasional', viral: 'Ramai dibicarakan', internasional: 'Internasional' } as const;

/** Rekap berita pagi (M5b, PRD §5.13): 5–10 berita, nilai satu per satu, lalu selesai. */
export default function Berita() {
  const c = useColors();
  const toast = useToast();
  const params = useLocalSearchParams<{ day?: string; t?: string }>();
  const today = dayKey();
  const [day, setDay] = useState(params.day && /^\d{4}-\d{2}-\d{2}$/.test(params.day) ? params.day : today);
  const items = useNewsDay(day);
  const days = useNewsDays();
  const [config, setConfig] = useState(newsConfig);
  const [showSettings, setShowSettings] = useState(!config.url || !config.token);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (params.day) setDay(params.day);
  }, [params.day, params.t]);

  useEffect(() => {
    UsageMonitor.cancelNewsNotification();
  }, []);

  const load = useCallback(
    async (d: string, quiet: boolean) => {
      if (!newsConfig().url) return;
      setLoading(true);
      setStatus(null);
      try {
        const r = await fetchDigest(d);
        if (r === 'none') setStatus(d === today ? 'Rekap hari ini belum dibuat. Biasanya siap sebelum 06.30.' : 'Tidak ada rekap untuk hari itu.');
      } catch (e) {
        if (!quiet) setStatus((e as Error).message === 'Aborted' ? 'Server tidak menjawab.' : (e as Error).message);
        else setStatus('Server belum terjangkau. Coba ambil ulang nanti.');
      } finally {
        setLoading(false);
      }
      void flushFeedback();
    },
    [today],
  );

  // Ambil otomatis bila hari itu belum ada di HP.
  useEffect(() => {
    if (items && items.length === 0) void load(day, true);
  }, [day, items?.length === 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const rate = (it: NewsRow, choice: NewsChoice, reasons: string[] = []) => {
    rateNews(it.id, choice, reasons);
    void flushFeedback();
  };

  const rated = items?.filter((i) => i.choice).length ?? 0;
  const chipDays = [...new Set([today, ...days])].slice(0, 8);

  return (
    <Screen
      title="Berita"
      subtitle={items && items.length ? `${items.length} berita · ${rated} dinilai` : 'Rekap pagi'}
      withTabBar={false}
      left={<IconButton icon={ChevronLeft} label="Kembali" onPress={() => router.back()} />}
      right={<IconButton icon={Settings2} label="Pengaturan server berita" onPress={() => setShowSettings((s) => !s)} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {chipDays.map((d) => (
          <Chip key={d} label={d === today ? 'Hari ini' : shortDay(d, today)} selected={d === day} onPress={() => setDay(d)} />
        ))}
      </ScrollView>

      {showSettings ? (
        <NewsSettings
          initial={config}
          onSaved={(cfg) => {
            setConfig(cfg);
            setShowSettings(false);
            toast(cfg.enabled ? 'Tersimpan. Rekap dikirim tiap 06.30.' : 'Tersimpan. Notifikasi pagi mati.');
            void load(day, false);
          }}
        />
      ) : null}

      {items?.map((it) => (
        <Tile key={it.id} wide>
          <Text variant="kicker">
            {CATEGORY_LABEL[it.category]}
            {it.outside ? ' · di luar kebiasaanmu' : ''}
          </Text>
          <Text weight="semibold">{it.title}</Text>
          <Text>{it.summary}</Text>
          <Pressable
            onPress={() => Linking.openURL(it.url)}
            accessibilityRole="link"
            accessibilityLabel={`Baca di sumber: ${it.sources.join(', ')}`}
            hitSlop={8}
            className="min-h-[40px] flex-row items-center gap-1.5 self-start">
            <ExternalLink size={14} color={c.accent} strokeWidth={2} />
            <Text variant="small" tone="accent">
              {it.sources.join(', ') || 'Sumber'}
            </Text>
          </Pressable>
          <ChipRow>
            {NEWS_CHOICES.map((ch) => (
              <Chip key={ch.value} label={ch.label} selected={it.choice === ch.value} onPress={() => rate(it, ch.value, ch.value === 'tidak' ? it.reasons : [])} />
            ))}
          </ChipRow>
          {it.choice === 'tidak' ? (
            <ChipRow>
              {NEWS_REASONS.map((r) => {
                const on = it.reasons.includes(r.value);
                return (
                  <Chip
                    key={r.value}
                    label={r.label}
                    selected={on}
                    onPress={() => rate(it, 'tidak', on ? it.reasons.filter((x) => x !== r.value) : [...it.reasons, r.value])}
                  />
                );
              })}
            </ChipRow>
          ) : null}
        </Tile>
      ))}

      {items && items.length > 0 ? (
        <Text variant="small" className="text-center">
          Itu saja untuk hari ini.
        </Text>
      ) : null}
      {status ? <Text variant="small">{status}</Text> : null}
      {config.url ? (
        <Button label={loading ? 'Mengambil…' : 'Ambil ulang'} kind="ghost" onPress={() => load(day, false)} disabled={loading} />
      ) : null}
    </Screen>
  );
}

function NewsSettings({ initial, onSaved }: { initial: { url: string; token: string; enabled: boolean }; onSaved: (c: { url: string; token: string; enabled: boolean }) => void }) {
  const c = useColors();
  const [url, setUrl] = useState(initial.url);
  const [token, setToken] = useState(initial.token);
  const [enabled, setEnabled] = useState(initial.url ? initial.enabled : true);
  const [urlError, setUrlError] = useState<string>();
  const [tokenError, setTokenError] = useState<string>();

  const save = () => {
    const u = normalizeServerUrl(url);
    const t = token.trim();
    setUrlError(u ? undefined : 'Alamat harus diawali https://');
    setTokenError(t.length >= 24 ? undefined : 'Token minimal 24 karakter.');
    if (!u || t.length < 24) return;
    UsageMonitor.setNewsConfig(u, t, enabled);
    onSaved({ url: u, token: t, enabled });
  };

  return (
    <Tile wide>
      <Text variant="kicker">Server berita</Text>
      <TextField
        label="Alamat server"
        value={url}
        onChangeText={(v) => {
          setUrl(v);
          setUrlError(undefined);
        }}
        placeholder="https://…"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        error={urlError}
      />
      <TextField
        label="Token akses"
        value={token}
        onChangeText={(v) => {
          setToken(v);
          setTokenError(undefined);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        error={tokenError}
      />
      <View className="min-h-[52px] flex-row items-center gap-3">
        <View className="flex-1">
          <Text>Notifikasi pukul 06.30</Text>
          <Text variant="small">Berita teratas dengan tombol Penting · Biasa · Tidak perlu</Text>
        </View>
        <Switch value={enabled} onValueChange={setEnabled} accessibilityLabel="Notifikasi rekap berita pukul 06.30" trackColor={{ false: c.line, true: c.accent }} thumbColor={c.surface} />
      </View>
      <Text variant="small">Yang dikirim ke server hanya ID berita, penilaianmu, dan alasannya. Alamat dan token disimpan di HP ini saja.</Text>
      <Button label="Simpan" onPress={save} />
    </Tile>
  );
}
