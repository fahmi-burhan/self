import { cleanHabit, displayName, moveInOrder, validateHabit, type HabitInput } from './habit';

const base: HabitInput = { name: 'Olahraga', kind: 'baik', form: 'durasi', hidden: false, alias: '' };
const others = [
  { name: 'Dhuha', alias: null },
  { name: 'Rahasia', alias: 'Kebiasaan B' },
];

describe('validateHabit', () => {
  it('isian wajar lolos', () => {
    expect(validateHabit(base, others)).toEqual({});
  });

  it('nama kosong, terlalu panjang, atau sama dengan yang lain ditolak', () => {
    expect(validateHabit({ ...base, name: '   ' }, others).name).toBe('Nama wajib diisi.');
    expect(validateHabit({ ...base, name: 'x'.repeat(41) }, others).name).toMatch(/Maksimal/);
    expect(validateHabit({ ...base, name: ' dhuha ' }, others).name).toMatch(/Sudah ada/);
    // samaran kebiasaan lain juga dianggap terpakai
    expect(validateHabit({ ...base, name: 'kebiasaan b' }, others).name).toMatch(/Sudah ada/);
  });

  it('tersamar wajib punya samaran yang beda dari nama asli dan belum dipakai', () => {
    expect(validateHabit({ ...base, hidden: true, alias: '' }, others).alias).toMatch(/Isi nama samaran/);
    expect(validateHabit({ ...base, hidden: true, alias: 'olahraga' }, others).alias).toMatch(/berbeda/);
    expect(validateHabit({ ...base, hidden: true, alias: 'Kebiasaan B' }, others).alias).toMatch(/sudah dipakai/);
    expect(validateHabit({ ...base, hidden: true, alias: 'Kebiasaan C' }, others)).toEqual({});
  });

  it('samaran diabaikan bila tidak tersamar', () => {
    expect(validateHabit({ ...base, alias: 'Dhuha' }, others)).toEqual({});
    expect(cleanHabit({ ...base, alias: 'Dhuha' }).alias).toBe('');
  });
});

it('cleanHabit merapikan spasi', () => {
  expect(cleanHabit({ ...base, name: '  Baca   buku ', hidden: true, alias: ' K  1 ' })).toMatchObject({ name: 'Baca buku', alias: 'K 1' });
});

it('displayName memakai samaran untuk kebiasaan tersamar', () => {
  expect(displayName({ name: 'Asli', alias: 'Kebiasaan A', hidden: true })).toBe('Kebiasaan A');
  expect(displayName({ name: 'Dhuha', alias: null, hidden: false })).toBe('Dhuha');
});

it('moveInOrder menukar dengan tetangga dan aman di ujung', () => {
  expect(moveInOrder(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
  expect(moveInOrder(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b']);
  expect(moveInOrder(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
  expect(moveInOrder(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c']);
});
