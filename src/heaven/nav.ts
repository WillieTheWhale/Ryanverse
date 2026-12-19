// Moving between the blog's pages without reloading the machine: only the screen's content is replaced,
// the way a frameset kept its frame. The music keeps playing and the star keeps walking.
// Every page is also a complete document, so with scripting off (or on any failure) links simply load.
type OnSwap = (from: Document) => void;
let onSwap: OnSwap = () => {};
let ctl: AbortController | null = null;
const screen = () => document.getElementById('screen') as HTMLElement;
const lowRoad = () => document.documentElement.classList.contains('low-road');
const inBlog = (path: string) => path.startsWith('/heaven/') && path.endsWith('/');

function scrollScreen(y: number, hash = '') {
  const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
  if (target) { target.scrollIntoView(); return; }
  // 'instant': the screen scrolls smoothly for the reader, but a new page must simply be at its place
  (lowRoad() ? window : screen()).scrollTo({ top: y, behavior: 'instant' });
}
const scrolled = () => (lowRoad() ? scrollY : screen().scrollTop);

/** Styles the new page needs that this one does not have yet. */
function adoptStyles(doc: Document) {
  const have = new Set([...document.querySelectorAll('style')].map((s) => s.textContent));
  for (const s of doc.querySelectorAll('style')) if (!have.has(s.textContent)) document.head.append(document.importNode(s, true));
  const links = new Set([...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map((l) => l.href));
  for (const l of doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) if (!links.has(new URL(l.getAttribute('href')!, location.href).href)) document.head.append(document.importNode(l, true));
}

export async function go(url: URL, push = true, y = 0): Promise<void> {
  ctl?.abort();
  const mine = (ctl = new AbortController());
  const hard = () => { location.href = url.href; };
  screen().setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(url.pathname + url.search, { signal: mine.signal, headers: { Accept: 'text/html' } });
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('text/html')) return hard();
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    const page = doc.querySelector('#screen > .page');
    const machine = doc.getElementById('machine');
    const here = screen().querySelector(':scope > .page');
    if (!page || !machine || !here) return hard();
    if (mine.signal.aborted) return;
    adoptStyles(doc);
    if (push) {
      history.replaceState({ ...history.state, y: scrolled() }, '');
      history.pushState({ y: 0 }, '', url);
    }
    here.replaceWith(document.importNode(page, true));
    document.title = doc.title;
    const section = machine.dataset.section ?? '';
    document.getElementById('machine')!.dataset.section = section;
    for (const k of document.querySelectorAll<HTMLElement>('[data-key]')) {
      if (k.dataset.key === section) k.setAttribute('aria-current', 'page'); else k.removeAttribute('aria-current');
    }
    scrollScreen(y, push ? url.hash : '');
    screen().focus({ preventScroll: true });
    onSwap(doc);
  } catch (err) {
    if ((err as Error).name !== 'AbortError') hard();
  } finally {
    if (ctl === mine) { ctl = null; screen().removeAttribute('aria-busy'); }
  }
}

export function initNav(after: OnSwap) {
  onSwap = after;
  history.scrollRestoration = 'manual';
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || a.target || a.hasAttribute('download') || a.dataset.full !== undefined) return;
    const url = new URL(a.href);
    if (url.origin !== location.origin || !inBlog(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) {
      if (url.hash) return;                 // a place on this page: the browser scrolls to it
      e.preventDefault();
      scrollScreen(0);
      return;
    }
    e.preventDefault();
    void go(url);
  });
  addEventListener('popstate', (e) => { void go(new URL(location.href), false, (e.state as { y?: number } | null)?.y ?? 0); });
}
