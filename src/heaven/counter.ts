// The visitor counter, browser side.
// A visit is a browser's first view of the blog in a session. The first call in a session asks the server to count
// it (POST); every later call only reads the number (GET). The server has its own guards (notes/api.md), so a
// second tab or a cleared sessionStorage does not count twice.

const ENDPOINT = '/api/visits/';
const FLAG = 'rp-visit'; // sessionStorage: this session has been counted

let asking: Promise<number | null> | null = null; // only while a request is on its way, so two callers share it

function counted(): boolean {
  try {
    return sessionStorage.getItem(FLAG) !== null;
  } catch {
    return false; // storage switched off: ask to be counted each time; the server holds the count for 30 minutes
  }
}

function remember(): void {
  try {
    sessionStorage.setItem(FLAG, '1');
  } catch {
    /* nothing to do */
  }
}

async function ask(method: 'GET' | 'POST'): Promise<number | null> {
  try {
    const res = await fetch(ENDPOINT, { method, headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const count = (data as { count?: unknown } | null)?.count;
    return typeof count === 'number' && Number.isFinite(count) ? count : null;
  } catch {
    return null;
  }
}

/**
 * Counts this visit if the session has not been counted yet, and gives the number of visits so far.
 * null: there is no counter here (the editing server has no API), or it could not be reached. Never throws.
 */
export async function countVisit(): Promise<number | null> {
  // A copy on a host with no server code (GitHub Pages; scripts/pages.mjs marks it <html data-static>) has no counter to ask.
  if (document.documentElement.hasAttribute('data-static')) return null;
  asking ??= (async () => {
    const first = !counted();
    const count = await ask(first ? 'POST' : 'GET');
    if (first && count !== null) remember();
    return count;
  })().finally(() => {
    asking = null;
  });
  return asking;
}
