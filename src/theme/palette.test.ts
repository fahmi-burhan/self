import { readFileSync } from 'fs';
import { join } from 'path';

import { palette, type ColorToken } from './palette';

/** Ambil pasangan --nama: R G B dari satu blok CSS. */
function parseVars(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([a-z0-9-]+):\s*(\d+)\s+(\d+)\s+(\d+);/g)) {
    const hex = [m[2], m[3], m[4]].map((n) => Number(n).toString(16).padStart(2, '0')).join('');
    out[m[1]] = `#${hex.toUpperCase()}`;
  }
  return out;
}

const css = readFileSync(join(__dirname, '../../global.css'), 'utf8');
const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
const lightVars = parseVars(css.slice(0, darkStart));
const darkVars = parseVars(css.slice(darkStart));

describe('token warna', () => {
  const tokens = Object.keys(palette.light) as ColorToken[];

  it('global.css dan palette.ts punya token yang sama', () => {
    expect(Object.keys(lightVars).sort()).toEqual([...tokens].sort());
    expect(Object.keys(darkVars).sort()).toEqual([...tokens].sort());
  });

  it.each(tokens)('nilai %s sama di mode terang dan gelap', (token) => {
    expect(lightVars[token]).toBe(palette.light[token].toUpperCase());
    expect(darkVars[token]).toBe(palette.dark[token].toUpperCase());
  });
});
