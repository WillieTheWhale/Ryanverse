// Cleaning and checking what a visitor typed. Nothing here escapes HTML: the text is stored as text and the pages
// put it on screen as text (textContent), so "<b>" stays the four characters it is.

/** Characters as a person counts them: code points, the same count SQLite's length() gives. */
export function count(text: string): number {
  let n = 0;
  for (const _ of text) n++;
  return n;
}

const LINE_BREAK = /\r\n?|[\n\u000B\u000C\u0085\u2028\u2029]/g;
const CONTROL = /\p{Cc}/gu; // U+0000 to U+001F and U+007F to U+009F
const CONTROL_BUT_NEWLINE = /[^\P{Cc}\n]/gu;
const SOMETHING_TO_SEE = /[^\p{Z}\p{C}]/u;

/** A half of a surrogate pair on its own is not text; it becomes U+FFFD. Then NFC. */
function tidy(text: string): string {
  const whole = typeof text.toWellFormed === 'function' ? text.toWellFormed() : text;
  return whole.normalize('NFC');
}

/** One line: every tab or line break becomes a space, the other control characters go, the ends are trimmed. */
export function line(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return tidy(value).replace(LINE_BREAK, ' ').replace(/\t/g, ' ').replace(CONTROL, '').trim();
}

/** Several lines: line breaks stay (as \n), never more than one empty line in a row. */
export function lines(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return tidy(value)
    .replace(LINE_BREAK, '\n')
    .replace(/\t/g, ' ')
    .replace(CONTROL_BUT_NEWLINE, '')
    .replace(/[^\S\n]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Between min and max characters, and not made of spaces and invisible characters alone. */
export function fits(text: string | null, min: number, max: number): text is string {
  if (text === null) return false;
  const n = count(text);
  return n >= min && n <= max && SOMETHING_TO_SEE.test(text);
}

/** A visitor's site: '' for none, the address as the URL parser writes it, or null when it will not do. */
export function site(value: unknown): string | null {
  if (value === undefined || value === null) return '';
  const text = line(value);
  if (text === null) return null;
  if (text === '') return '';
  if (count(text) > 200) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (!url.hostname || url.username || url.password) return null;
  return url.href.length <= 200 ? url.href : null;
}

/** The id of one of the page's pictures: '' for none, or null when it is not an id at all. */
export function avatar(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return '';
  return typeof value === 'string' && /^[a-z0-9-]{1,32}$/.test(value) ? value : null;
}

/** ?before=<id>&limit=<n>: null when either is not a whole number above zero. A limit over `max` is cut to it. */
export function paging(query: URLSearchParams, max: number, usual: number): { before: number | null; limit: number } | null {
  const whole = (text: string | null): number | null => (text !== null && /^[1-9]\d{0,14}$/.test(text) ? Number(text) : null);
  let before: number | null = null;
  let limit = usual;
  if (query.has('before')) {
    before = whole(query.get('before'));
    if (before === null) return null;
  }
  if (query.has('limit')) {
    const asked = whole(query.get('limit'));
    if (asked === null) return null;
    limit = Math.min(asked, max);
  }
  return { before, limit };
}

/** SQLite writes '2026-12-19 23:05:11' (UTC); browsers want '2026-12-19T23:05:11Z'. */
export function isoTime(stamp: unknown): string {
  const text = String(stamp ?? '');
  return /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(text) ? `${text.replace(' ', 'T')}Z` : text;
}

/** Reads a request body, but never more than `max` bytes of it. null: it was larger. */
export async function readBody(request: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (Number(request.headers.get('content-length') ?? 0) > max) return null;
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    whole.set(chunk, at);
    at += chunk.byteLength;
  }
  return whole;
}
