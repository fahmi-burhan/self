/**
 * Sumber RSS rekap berita (keputusan pemilik 2026-12-15): nasional, viral di medsos, dan internasional
 * yang menyangkut sistem pemerintahan dan sistem sosial (geopolitik, dunia Islam, kebijakan negara besar).
 * Hanya judul dan cuplikan RSS yang dipakai; isi halaman artikel tidak diambil.
 * Semua URL dicek 2026-12-15. Ubah daftar ini bila sumber mati atau ingin ditambah.
 */
export type Category = 'nasional' | 'viral' | 'internasional';

export type Source = { id: string; name: string; url: string; category: Category; kind?: 'rss' | 'google-trends' };

export const SOURCES: Source[] = [
  // nasional
  { id: 'antara-terkini', name: 'Antara', url: 'https://www.antaranews.com/rss/terkini.xml', category: 'nasional' },
  { id: 'antara-top', name: 'Antara', url: 'https://www.antaranews.com/rss/top-news.xml', category: 'nasional' },
  { id: 'antara-politik', name: 'Antara', url: 'https://www.antaranews.com/rss/politik.xml', category: 'nasional' },
  { id: 'cnn-nasional', name: 'CNN Indonesia', url: 'https://www.cnnindonesia.com/nasional/rss', category: 'nasional' },
  { id: 'tempo-nasional', name: 'Tempo', url: 'https://rss.tempo.co/nasional', category: 'nasional' },
  { id: 'detik-berita', name: 'detikNews', url: 'https://news.detik.com/berita/rss', category: 'nasional' },
  { id: 'kumparan', name: 'kumparan', url: 'https://lapi.kumparan.com/v2.0/rss/', category: 'nasional' },
  { id: 'bbc-indonesia', name: 'BBC News Indonesia', url: 'https://feeds.bbci.co.uk/indonesia/rss.xml', category: 'nasional' },
  { id: 'republika', name: 'Republika', url: 'https://www.republika.co.id/rss', category: 'nasional' },
  { id: 'cnbc-news', name: 'CNBC Indonesia', url: 'https://www.cnbcindonesia.com/news/rss', category: 'nasional' },
  // viral / ramai dibicarakan
  { id: 'google-trends-id', name: 'Google Trends', url: 'https://trends.google.com/trending/rss?geo=ID', category: 'viral', kind: 'google-trends' },
  { id: 'detik-pop', name: 'detikPop', url: 'https://www.detik.com/pop/rss', category: 'viral' },
  { id: 'viva', name: 'VIVA', url: 'https://www.viva.co.id/get/all', category: 'viral' },
  // internasional
  { id: 'antara-dunia', name: 'Antara', url: 'https://www.antaranews.com/rss/dunia.xml', category: 'internasional' },
  { id: 'cnn-internasional', name: 'CNN Indonesia', url: 'https://www.cnnindonesia.com/internasional/rss', category: 'internasional' },
  { id: 'republika-internasional', name: 'Republika', url: 'https://www.republika.co.id/rss/internasional', category: 'internasional' },
  { id: 'aljazeera', name: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', category: 'internasional' },
  { id: 'middle-east-eye', name: 'Middle East Eye', url: 'https://www.middleeasteye.net/rss', category: 'internasional' },
];
