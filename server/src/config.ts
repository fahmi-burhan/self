/**
 * Konfigurasi dari variabel lingkungan (server/.env di VPS, tidak pernah di-commit).
 * Lihat deploy/env.example.
 */
import { readFileSync } from 'node:fs';

/** Muat server/.env sederhana (KEY=VALUE per baris) bila ada; variabel yang sudah diset tidak ditimpa. */
export function loadEnvFile(path = '.env') {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trimStart().startsWith('#')) continue;
    const value = m[2].replace(/^"(.*)"$/, '$1');
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}

export type Config = {
  port: number;
  dbPath: string;
  /** token akses pribadi yang dikirim aplikasi (Authorization: Bearer …) */
  apiToken: string;
  /** model untuk memilih dan merekap berita (ID persis dari penyedia) */
  model: string;
  /**
   * Alamat API lain yang kompatibel dengan format Anthropic (mis. penjual kembali). Kosong = API Anthropic resmi.
   * Bila diisi, jawaban diminta sebagai JSON lewat prompt (structured outputs belum tentu didukung).
   */
  aiBaseUrl: string;
  /** jumlah kandidat maksimal yang dikirim ke AI per hari */
  maxCandidates: number;
};

export function readConfig(env = process.env): Config {
  const apiToken = env.SELF_API_TOKEN ?? '';
  if (apiToken.length < 24) throw new Error('SELF_API_TOKEN belum diisi (minimal 24 karakter acak).');
  return {
    port: Number(env.PORT ?? 3360),
    dbPath: env.SELF_DB_PATH ?? './data/self.db',
    apiToken,
    model: env.SELF_NEWS_MODEL || 'claude-haiku-5-5',
    aiBaseUrl: env.SELF_AI_BASE_URL ?? '',
    maxCandidates: Number(env.SELF_NEWS_MAX_CANDIDATES ?? 160),
  };
}
