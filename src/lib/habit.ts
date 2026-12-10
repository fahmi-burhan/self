/** Logika murni untuk mengelola kebiasaan (tanpa DB). */

export type HabitKind = 'baik' | 'buruk' | 'netral';
export type HabitForm = 'titik' | 'durasi';

export type HabitInput = {
  name: string;
  kind: HabitKind;
  form: HabitForm;
  hidden: boolean;
  alias: string;
};

export type HabitErrors = Partial<Record<'name' | 'alias', string>>;

export const NAME_MAX = 40;

const norm = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Rapikan isian: spasi berlebih dibuang; samaran dikosongkan bila tidak tersamar. */
export function cleanHabit(input: HabitInput): HabitInput {
  return { ...input, name: norm(input.name), alias: input.hidden ? norm(input.alias) : '' };
}

/**
 * Periksa isian. `others` = nama tampil kebiasaan aktif lain (nama asli dan samaran),
 * supaya dua tombol di "Catat cepat" tidak berlabel sama.
 */
export function validateHabit(input: HabitInput, others: { name: string; alias: string | null }[]): HabitErrors {
  const h = cleanHabit(input);
  const errors: HabitErrors = {};
  const taken = new Set(others.flatMap((o) => [o.name, o.alias ?? '']).filter(Boolean).map((s) => s.toLowerCase()));

  if (!h.name) errors.name = 'Nama wajib diisi.';
  else if (h.name.length > NAME_MAX) errors.name = `Maksimal ${NAME_MAX} huruf.`;
  else if (taken.has(h.name.toLowerCase())) errors.name = 'Sudah ada kebiasaan dengan nama ini.';

  if (h.hidden) {
    if (!h.alias) errors.alias = 'Isi nama samaran untuk kebiasaan tersamar.';
    else if (h.alias.length > NAME_MAX) errors.alias = `Maksimal ${NAME_MAX} huruf.`;
    else if (h.alias.toLowerCase() === h.name.toLowerCase()) errors.alias = 'Nama samaran harus berbeda dari nama asli.';
    else if (taken.has(h.alias.toLowerCase())) errors.alias = 'Nama samaran ini sudah dipakai.';
  }
  return errors;
}

/** Nama yang tampil di layar umum dan notifikasi. */
export function displayName(h: { name: string; alias: string | null; hidden: boolean }) {
  return h.hidden ? (h.alias ?? 'Tersamar') : h.name;
}

/** Urutan baru setelah memindah satu kebiasaan naik/turun; mengembalikan id berurutan. */
export function moveInOrder(ids: string[], id: string, dir: -1 | 1): string[] {
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
