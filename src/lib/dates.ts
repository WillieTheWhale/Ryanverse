// Dates in the content files are "2026", "2026-05" or "2026-05-17".
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function parts(d: string | null | undefined) {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(d ?? '');
  return m ? { y: +m[1], m: m[2] ? +m[2] : 0, d: m[3] ? +m[3] : 0 } : null;
}
/** "May 2026", or "2026" when only the year is known. */
export function monthYear(d: string | null | undefined, long = false) {
  const p = parts(d);
  if (!p) return '';
  return p.m ? `${(long ? LONG : SHORT)[p.m - 1]} ${p.y}` : String(p.y);
}
/** "November 5, 2025" */
export function fullDate(d: string | null | undefined) {
  const p = parts(d);
  if (!p) return '';
  return p.d ? `${LONG[p.m - 1]} ${p.d}, ${p.y}` : monthYear(d, true);
}
/** "May 2026 – present", "Sep 2024 – Jun 2025", "2022–2024", "2023", "Present" or "". */
export function range(start?: string | null, end?: string | null, current?: boolean) {
  const a = parts(start), b = parts(end);
  if (a && current) return `${monthYear(start)} – present`;
  if (a && b) return a.m || b.m ? `${monthYear(start)} – ${monthYear(end)}` : a.y === b.y ? String(a.y) : `${a.y}–${b.y}`;
  if (a) return monthYear(start);
  if (b) return monthYear(end);
  return '';   // no dates given: say nothing, even for a role marked current
}
/** A number that sorts newest first. Unknown dates sort last. */
export const stamp = (d?: string | null) => { const p = parts(d); return p ? p.y * 10000 + (p.m || 0) * 100 + (p.d || 0) : 0; };
