/** Mengambil dan membaca RSS 2.0 / Atom, termasuk format Google Trends. */
import { XMLParser } from 'fast-xml-parser';

import type { Source } from './sources.js';

export type FeedItem = {
  sourceId: string;
  sourceName: string;
  category: Source['category'];
  url: string;
  title: string;
  snippet: string;
  /** epoch ms; 0 bila tidak diketahui */
  publishedAt: number;
};

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text', processEntities: true, htmlEntities: true });

const arr = <T>(v: T | T[] | undefined): T[] => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

function text(v: unknown): string {
  if (v === undefined || v === null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'object' && '#text' in (v as Record<string, unknown>)) return text((v as Record<string, unknown>)['#text']);
  return '';
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Entitas yang tersisa di teks (sebagian feed meng-encode dua kali, mis. `&amp;#039;`). */
export function decodeEntities(s: string): string {
  const once = (x: string) => x.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
  return once(once(s));
}

/** Buang tag HTML, uraikan entitas, rapatkan spasi, potong ke `max` karakter. */
export function cleanText(s: string, max = 280): string {
  const t = decodeEntities(
    s
      .replace(/<!\[CDATA\[|\]\]>/g, '')
      .replace(/<[^>]*>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function time(v: unknown): number {
  const t = Date.parse(text(v));
  return Number.isFinite(t) ? t : 0;
}

export function parseFeed(xml: string, source: Source): FeedItem[] {
  const doc = parser.parse(xml);
  const base = { sourceId: source.id, sourceName: source.name, category: source.category };
  const out: FeedItem[] = [];

  if (doc.rss?.channel) {
    for (const it of arr(doc.rss.channel.item)) {
      if (source.kind === 'google-trends') {
        // Topik pencarian yang sedang naik; berita pertama dipakai sebagai konteks.
        const news = arr(it['ht:news_item'])[0];
        const term = cleanText(text(it.title), 120);
        const traffic = text(it['ht:approx_traffic']);
        const headline = news ? cleanText(text(news['ht:news_item_title']), 200) : '';
        const url = news ? text(news['ht:news_item_url']) : '';
        if (!term || !url) continue;
        out.push({ ...base, url, title: `Ramai dicari: ${term}`, snippet: [headline, traffic && `${traffic} pencarian`].filter(Boolean).join(' · '), publishedAt: time(it.pubDate) });
        continue;
      }
      const url = text(it.link) || text(it.guid);
      const title = cleanText(text(it.title), 200);
      if (!url || !title) continue;
      out.push({ ...base, url, title, snippet: cleanText(text(it.description)), publishedAt: time(it.pubDate ?? it['dc:date']) });
    }
  } else if (doc.feed?.entry) {
    for (const e of arr(doc.feed.entry)) {
      const links = arr(e.link) as Record<string, string>[];
      const url = links.find((l) => !l['@rel'] || l['@rel'] === 'alternate')?.['@href'] ?? '';
      const title = cleanText(text(e.title), 200);
      if (!url || !title) continue;
      out.push({ ...base, url, title, snippet: cleanText(text(e.summary ?? e.content)), publishedAt: time(e.published ?? e.updated) });
    }
  }
  return out;
}

/** Ambil satu feed dengan batas waktu; charset dibaca dari header (mis. Tempo memakai ISO-8859-15). */
export async function fetchFeed(source: Source, timeoutMs = 20_000): Promise<FeedItem[]> {
  const res = await fetch(source.url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; self-rss/0.1; pembaca RSS pribadi)', accept: 'application/rss+xml, application/xml, text/xml, */*' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const charset = /charset=([^;]+)/i.exec(res.headers.get('content-type') ?? '')?.[1]?.trim().toLowerCase() ?? 'utf-8';
  const buf = await res.arrayBuffer();
  let xml: string;
  try {
    xml = new TextDecoder(charset).decode(buf);
  } catch {
    xml = new TextDecoder('utf-8').decode(buf);
  }
  return parseFeed(xml, source);
}
