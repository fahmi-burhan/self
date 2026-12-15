/** API HTTP. Semua rute kecuali /health butuh `Authorization: Bearer <SELF_API_TOKEN>`. */
import { timingSafeEqual } from 'node:crypto';

import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';

import type { DB } from './db.js';
import { readDigest } from './digest.js';
import { REASONS } from './profile.js';
import { DAY_RE } from './time.js';

const FeedbackBody = z.object({
  items: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        choice: z.enum(['penting', 'biasa', 'tidak']),
        reasons: z.array(z.enum(REASONS)).max(REASONS.length).default([]),
        at: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(200),
});

function sameToken(given: string, expected: string) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createApp(db: DB, token: string) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    const m = /^Bearer (.+)$/.exec(req.get('authorization') ?? '');
    if (!m || !sameToken(m[1], token)) {
      res.status(401).json({ error: 'unauthorized' });
      return;
    }
    next();
  });

  /** Rekap satu hari. 404 bila belum dibuat. */
  app.get('/digest/:day', (req, res) => {
    const day = String(req.params.day);
    if (!DAY_RE.test(day)) {
      res.status(400).json({ error: 'tanggal harus YYYY-MM-DD' });
      return;
    }
    const digest = readDigest(db, day);
    if (!digest) {
      res.status(404).json({ error: 'belum ada rekap' });
      return;
    }
    res.json(digest);
  });

  /** Daftar rekap sejak tanggal tertentu (maks. 31 hari), untuk mengejar hari yang terlewat. */
  app.get('/digests', (req, res) => {
    const from = String(req.query.from ?? '');
    if (!DAY_RE.test(from)) {
      res.status(400).json({ error: 'from harus YYYY-MM-DD' });
      return;
    }
    const days = db.prepare('SELECT day FROM digest WHERE day >= ? ORDER BY day LIMIT 31').all(from) as { day: string }[];
    res.json({ digests: days.map((d) => readDigest(db, d.day)) });
  });

  /** Penilaian dari aplikasi; boleh dikirim ulang (penilaian terakhir yang dipakai). */
  app.post('/feedback', (req, res) => {
    const parsed = FeedbackBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'format penilaian tidak sah' });
      return;
    }
    const exists = db.prepare('SELECT 1 FROM digest_item WHERE id = ?');
    const upsert = db.prepare(
      `INSERT INTO feedback (item_id, choice, reasons, at, received_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(item_id) DO UPDATE SET choice = excluded.choice, reasons = excluded.reasons, at = excluded.at, received_at = excluded.received_at
       WHERE excluded.at >= feedback.at`,
    );
    const now = Date.now();
    let saved = 0;
    const unknown: string[] = [];
    db.transaction(() => {
      for (const f of parsed.data.items) {
        if (!exists.get(f.itemId)) {
          unknown.push(f.itemId);
          continue;
        }
        upsert.run(f.itemId, f.choice, JSON.stringify(f.choice === 'tidak' ? f.reasons : []), f.at, now);
        saved++;
      }
    })();
    // ID yang tidak dikenal tetap dianggap selesai agar antrean di HP tidak macet.
    res.json({ saved, unknown });
  });

  return app;
}
