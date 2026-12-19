// The guest book in the browser: fills the list with the approved entries and sends the form.
// Started by mount(root) on the outer element of Guestbook.astro (data-mount="guestbook"); the blog's frame calls it
// each time that content appears. Without this script the form still works as an ordinary form post.
// Class names and messages are listed in notes/api.md.
import { avatarImage, fillWithLines, make, readAvatars, say, timeNode, webAddress, type Avatar, type Entry } from './shared';

const API = '/api/guestbook/';
const PAGE_SIZE = 20;

/** Everything this script says to a visitor. Plain system text. */
const TEXT = {
  loading: 'Loading the entries.',
  empty: 'No entries yet.',
  off: 'The guest book is not running here.',
  moreFailed: 'More entries could not be loaded. Try again.',
  sending: 'Sending.',
  signed: 'Your entry is waiting for approval.',
  network: 'The entry could not be sent. Check the connection and try again.',
  failed: 'The entry could not be saved. Try again.',
};

/** What to say for each refusal of POST /api/guestbook/ (also arrives as ?error=<code> after a plain form post). */
const REFUSALS = new Map<string, string>([
  ['name', 'Name: 1 to 40 characters.'],
  ['message', 'Message: 1 to 1000 characters.'],
  ['site', 'Site: a full http or https address, up to 200 characters.'],
  ['avatar', 'That picture is not on the list.'],
  ['spam', 'The form was filled in a way that looks automated. Reload the page and try again.'],
  ['too_fast', 'That was sent too quickly. Wait a few seconds and send it again.'],
  ['rate_limited', 'Too many entries from this address. Try again in an hour.'],
  ['full', 'The guest book is not taking new entries right now. Try again another day.'],
  ['origin', 'The entry has to be sent from this page.'],
  ['unavailable', TEXT.off],
]);
/** The sentence for a refusal code. A code that is not on the list (the address bar can hold anything) gets the general one. */
const refusal = (code: unknown): string => (typeof code === 'string' ? REFUSALS.get(code) : undefined) ?? TEXT.failed;

const mounted = new WeakSet<HTMLElement>();

function entryNode(entry: Entry, avatars: Map<string, Avatar>): HTMLLIElement {
  const item = make('li', 'gb-entry');
  item.dataset.id = String(entry.id);
  item.tabIndex = -1; // so that "More entries" can hand the focus to the first new one
  const picture = avatarImage(avatars, entry.avatar);
  if (picture) item.append(picture);
  const head = make('p', 'gb-head');
  const name = make('span', 'gb-name', entry.name);
  name.dir = 'auto';
  head.append(name, ' ', timeNode(entry.created_at));
  const url = webAddress(entry.site);
  if (url) {
    const link = make('a', 'gb-site', url.hostname.replace(/^www\./, ''));
    link.href = url.href;
    link.rel = 'nofollow noopener ugc';
    head.append(' ', link);
  }
  const message = make('p', 'gb-message');
  message.dir = 'auto';
  fillWithLines(message, entry.message);
  item.append(head, message);
  return item;
}

/** One page of approved entries, or null when no guest book answered. */
async function fetchEntries(before: number | null): Promise<{ entries: Entry[]; more: boolean } | null> {
  try {
    const res = await fetch(`${API}?limit=${PAGE_SIZE}${before === null ? '' : `&before=${before}`}`, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { entries?: unknown; more?: unknown } | null;
    if (!data || !Array.isArray(data.entries)) return null;
    const entries = (data.entries as Partial<Entry>[])
      .filter((e) => e && typeof e.id === 'number' && typeof e.name === 'string' && typeof e.message === 'string')
      .map((e) => ({ id: e.id!, name: e.name!, message: e.message!, site: typeof e.site === 'string' ? e.site : '', avatar: typeof e.avatar === 'string' ? e.avatar : '', created_at: typeof e.created_at === 'string' ? e.created_at : '' }));
    return { entries, more: data.more === true };
  } catch {
    return null;
  }
}

/**
 * Brings one guest book to life. Safe to call again on the same element (the second call does nothing), and safe to
 * call on a fresh copy of the markup after the frame has swapped the page.
 */
export function mount(root: HTMLElement): void {
  if (mounted.has(root) || typeof fetch !== 'function') return;
  mounted.add(root);

  const part = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-gb="${name}"]`);
  const list = part<HTMLOListElement>('entries');
  const listStatus = part('list-status');
  const more = part<HTMLButtonElement>('more');
  const form = part<HTMLFormElement>('form');
  const formStatus = part('status') ?? listStatus;
  const avatars = readAvatars(root);
  const controls = (): (HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement)[] => (form ? Array.from(form.querySelectorAll('input, textarea, button')) : []);

  // The two notes for visitors without JavaScript (shown through :target after a plain form post) have done their job.
  for (const note of root.querySelectorAll('.gb-note')) note.remove();

  let oldest: number | null = null; // id of the last entry on screen; the next page starts below it
  let busy = false;
  let off = false;
  let shownAt = performance.now();

  /** No guest book answers at this address: say so on `line` and take the form out of use. */
  const switchOff = (line: HTMLElement | null): void => {
    off = true;
    root.dataset.state = 'off';
    for (const control of controls()) control.disabled = true;
    if (more) more.hidden = true;
    say(line, TEXT.off, 'error');
  };

  const loadPage = async (first: boolean): Promise<void> => {
    if (busy || off || !list) return;
    busy = true;
    if (first) {
      list.textContent = ''; // a copy of the markup may arrive with entries from an earlier life
      root.dataset.state = 'loading';
      say(listStatus, TEXT.loading, 'busy');
    }
    const hadFocus = !first && document.activeElement === more;
    const page = await fetchEntries(oldest);
    busy = false;
    if (!page) {
      if (first) switchOff(listStatus);
      else say(listStatus, TEXT.moreFailed, 'error');
      return;
    }
    const added = page.entries.map((entry) => entryNode(entry, avatars));
    list.append(...added);
    if (page.entries.length) oldest = page.entries[page.entries.length - 1]!.id;
    if (more) more.hidden = !page.more;
    say(listStatus, list.children.length ? '' : TEXT.empty);
    if (hadFocus) added[0]?.focus({ preventScroll: true });
    root.dataset.state = 'ready';
  };

  more?.addEventListener('click', () => void loadPage(false));

  if (form) {
    const timeField = form.elements.namedItem('t') as HTMLInputElement | null;
    const send = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    // Until a person presses the button the form says "0 ms on screen": a program that posts the form behind this
    // script's back is then refused as too fast. The real time is filled in below, when the form is sent.
    if (timeField) timeField.value = '0';

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (off || send?.disabled) return;
      const data = new FormData(form);
      const text = (name: string): string => {
        const value = data.get(name);
        return typeof value === 'string' ? value : '';
      };
      const body = { name: text('name'), message: text('message'), site: text('site'), avatar: text('avatar'), subject: text('subject'), t: Math.round(performance.now() - shownAt) };
      if (send) send.disabled = true;
      say(formStatus, TEXT.sending, 'busy');
      type Answer = { ok?: unknown; error?: unknown } | null;
      let res: Response | null = null;
      let reply: Answer = null;
      try {
        res = await fetch(form.getAttribute('action') || API, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) });
        reply = (await res.json().catch(() => null)) as Answer;
      } catch {
        res = null;
      }
      if (send) send.disabled = false;
      if (!res) {
        say(formStatus, TEXT.network, 'error'); // nothing came back; what was typed stays in the form
      } else if (reply?.ok === true) {
        form.reset();
        if (timeField) timeField.value = '0';
        shownAt = performance.now();
        say(formStatus, TEXT.signed, 'ok');
      } else if (reply?.error === 'unavailable' || (!reply && res.status === 404)) {
        switchOff(formStatus); // there is no guest book at this address
      } else {
        say(formStatus, refusal(reply?.error), 'error');
      }
    });
  }

  // After a plain form post the server sends the visitor back here with ?signed=1 or ?error=<code>.
  // Say it once, then take it out of the address so that a reload does not say it again.
  const query = new URLSearchParams(location.search);
  if (query.has('signed') || query.has('error')) {
    if (query.get('signed') === '1') say(formStatus, TEXT.signed, 'ok');
    else if (query.has('error')) say(formStatus, refusal(query.get('error')), 'error');
    query.delete('signed');
    query.delete('error');
    const rest = query.toString();
    const hash = /^#gb-(signed|error)$/.test(location.hash) ? '' : location.hash;
    try {
      history.replaceState(history.state, '', `${location.pathname}${rest ? `?${rest}` : ''}${hash}`);
    } catch {
      /* the address stays as it is */
    }
  }

  // A copy on a host with no server code (GitHub Pages; scripts/pages.mjs marks it <html data-static>) has no guest
  // book to ask: say so at once, without a request that can only fail.
  if (document.documentElement.hasAttribute('data-static')) {
    if (list) list.textContent = '';
    switchOff(listStatus);
    return;
  }

  void loadPage(true);
}
