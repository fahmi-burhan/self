/** Buat (atau buat ulang) rekap secara manual: `npm run digest -- [YYYY-MM-DD]`. */
import { loadEnvFile, readConfig } from './config.js';
import { openDb } from './db.js';
import { buildDigest } from './digest.js';
import { DAY_RE, wibDay } from './time.js';

loadEnvFile();
const config = readConfig();
const day = process.argv[2] ?? wibDay();
if (!DAY_RE.test(day)) throw new Error('Tanggal harus YYYY-MM-DD');
const db = openDb(config.dbPath);
const digest = await buildDigest(db, config, day, (m) => console.log(m));
console.log(`\nRekap ${digest.day} (${digest.ai ? 'AI' : 'cadangan tanpa AI'}):`);
for (const it of digest.items) console.log(`${it.rank}. [${it.category}${it.outside ? ', di luar kebiasaan' : ''}] ${it.title}\n   ${it.summary}\n   ${it.sources.join(', ')}`);
