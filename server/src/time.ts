/** Tanggal "YYYY-MM-DD" menurut Asia/Jakarta (rekap berita mengikuti hari WIB). */
export function wibDay(ms = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}

export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
