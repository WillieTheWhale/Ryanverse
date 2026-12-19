// The owner's side of the guest book in the browser: ask for the token, list the entries, approve, reject, remove.
// Started by mount(root) on the outer element of Admin.astro (data-mount="admin").
//
// The token is kept in sessionStorage (this tab, until it is closed) and travels only in the Authorization header.
// It is never put into an address, a cookie or the page.
import { avatarImage, fillWithLines, make, readAvatars, say, timeNode, webAddress, type Avatar, type Entry } from './shared';

const API = '/api/guestbook/admin/';
const KEY = 'rp-gb-admin';
const PAGE_SIZE = 50;

type Status = 'pending' | 'approved' | 'rejected';
type Action = 'approve' | 'reject' | 'delete';
const STATUSES: Status[] = ['pending', 'approved', 'rejected'];

const TEXT = {
  checking: 'Checking the token.',
  open: 'Open.',
  locked: 'Locked. The token is forgotten.',
  wrong: 'That token is wrong.',
  adminOff: 'The admin is switched off on this server: GUESTBOOK_ADMIN_TOKEN is not set, or it is shorter than 16 characters.',
  throttled: 'Too many wrong tokens from this address. Wait 15 minutes, then try again.',
  off: 'The guest book is not running here.',
  network: 'The server could not be reached. Try again.',
  failed: 'That did not work. Try again.',
  gone: 'That entry is no longer there.',
  approve: 'Approved. The entry now shows in the guest book.',
  reject: 'Rejected. The entry is not shown.',
  delete: 'Removed for good.',
  confirm: 'Press Remove again to delete this entry for good.',
};

function sentence(error: string): string {
  switch (error) {
    case 'unauthorized': return TEXT.wrong;
    case 'admin_off': return TEXT.adminOff;
    case 'too_many_attempts': return TEXT.throttled;
    case 'unavailable': return TEXT.off;
    case 'network': return TEXT.network;
    case 'not_found': return TEXT.gone;
    default: return TEXT.failed;
  }
}

interface Page {
  entries: Entry[];
  more: boolean;
  counts: Partial<Record<Status, number>>;
}
type Reply<T> = { ok: true; data: T } | { ok: false; error: string };

async function call<T>(token: string, method: 'GET' | 'POST', query: string, body?: unknown): Promise<Reply<T>> {
  // A header can only carry plain printable characters; a token with anything else cannot be the right one.
  if (!/^[\x20-\x7e]+$/.test(token)) return { ok: false, error: 'unauthorized' };
  let res: Response;
  try {
    res = await fetch(API + query, {
      method,
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { ok: false, error: 'network' };
  }
  const data = (await res.json().catch(() => null)) as ({ ok?: unknown; error?: unknown } & T) | null;
  if (data?.ok === true) return { ok: true, data };
  if (typeof data?.error === 'string') return { ok: false, error: data.error };
  return { ok: false, error: res.status === 404 ? 'unavailable' : 'failed' };
}

const recall = (): string => {
  try {
    return sessionStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
};
const keep = (token: string): void => {
  try {
    sessionStorage.setItem(KEY, token);
  } catch {
    /* it then lives only as long as this page */
  }
};
const forget = (): void => {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing kept */
  }
};

const mounted = new WeakSet<HTMLElement>();

/** Brings one admin view to life. A second call on the same element does nothing. */
export function mount(root: HTMLElement): void {
  if (mounted.has(root) || typeof fetch !== 'function') return;
  mounted.add(root);

  const part = <T extends HTMLElement>(name: string, within: ParentNode = root) => within.querySelector<T>(`[data-gba="${name}"]`);
  const login = part<HTMLFormElement>('login');
  const input = part<HTMLInputElement>('token');
  const openButton = part<HTMLButtonElement>('open');
  const lock = part<HTMLButtonElement>('lock');
  const status = part('status');
  const lists = part('lists');
  if (!login || !input || !openButton || !lists) return;
  const avatars: Map<string, Avatar> = readAvatars(root);

  interface Section {
    box: HTMLElement;
    title: HTMLElement | null;
    entries: HTMLElement;
    count: HTMLElement | null;
    empty: HTMLElement | null;
    more: HTMLButtonElement | null;
    oldest: number | null;
  }
  const sections = new Map<Status, Section>();
  for (const name of STATUSES) {
    const box = root.querySelector<HTMLElement>(`[data-gba-list="${name}"]`);
    const entries = box && part('entries', box);
    if (!box || !entries) continue;
    const section: Section = { box, title: box.querySelector<HTMLElement>('.gba-title'), entries, count: part('count', box), empty: part('empty', box), more: part<HTMLButtonElement>('more', box), oldest: null };
    section.more?.addEventListener('click', () => void loadList(name, false));
    sections.set(name, section);
  }

  let token = ''; // while the view is open
  let busy = false;

  const setBusy = (on: boolean): void => {
    busy = on;
    root.toggleAttribute('data-busy', on);
    for (const button of root.querySelectorAll<HTMLButtonElement>('button')) button.disabled = on;
    input.disabled = on;
  };

  const lockUp = (): void => {
    token = '';
    lists.hidden = true;
    for (const section of sections.values()) {
      section.entries.textContent = '';
      section.oldest = null;
      if (section.count) section.count.textContent = '';
    }
    login.hidden = false;
    if (lock) lock.hidden = true;
    delete root.dataset.state;
  };

  /** A request was refused. Only a wrong token is forgotten; the others say nothing about the token. */
  const refused = (error: string): void => {
    if (error === 'unauthorized') forget();
    if (error !== 'not_found' && error !== 'failed' && error !== 'network') lockUp();
    say(status, sentence(error), 'error');
    if (!login.hidden) input.focus({ preventScroll: true });
  };

  const entryNode = (entry: Entry, list: Status): HTMLLIElement => {
    const item = make('li', 'gba-entry');
    item.dataset.id = String(entry.id);
    const picture = avatarImage(avatars, entry.avatar);
    if (picture) item.append(picture);
    const head = make('p', 'gba-head');
    const name = make('span', 'gba-name', entry.name);
    name.dir = 'auto';
    name.id = `gba-name-${entry.id}`;
    head.append(name, ' ', timeNode(entry.created_at, true));
    if (entry.avatar && !picture) head.append(' ', make('span', 'gba-picture', `picture: ${entry.avatar}`));
    if (entry.site) {
      const url = webAddress(entry.site);
      if (url) {
        // The whole address, so the owner sees exactly what the guest book will link to.
        const link = make('a', 'gba-site', url.href);
        link.href = url.href;
        link.rel = 'nofollow noopener noreferrer ugc';
        head.append(' ', link);
      } else {
        head.append(' ', make('span', 'gba-site', entry.site));
      }
    }
    const message = make('p', 'gba-message');
    message.dir = 'auto';
    fillWithLines(message, entry.message);

    const actions = make('p', 'gba-entry-actions');
    const button = (label: string, className: string, onClick: (self: HTMLButtonElement) => void): HTMLButtonElement => {
      const b = make('button', className, label);
      b.type = 'button';
      b.setAttribute('aria-describedby', name.id); // read out as "Approve, <name>"
      b.addEventListener('click', () => onClick(b));
      return b;
    };
    if (list !== 'approved') actions.append(button('Approve', 'gba-approve', () => void act(entry.id, 'approve', list)), ' ');
    if (list === 'pending') actions.append(button('Reject', 'gba-reject', () => void act(entry.id, 'reject', list)), ' ');
    if (list !== 'pending') {
      // Removing cannot be undone, so it takes two presses within five seconds.
      let armed = 0;
      actions.append(
        button('Remove', 'gba-remove', (self) => {
          if (armed) {
            window.clearTimeout(armed);
            armed = 0;
            void act(entry.id, 'delete', list);
            return;
          }
          self.textContent = 'Remove for good?';
          self.dataset.armed = '';
          say(status, TEXT.confirm);
          armed = window.setTimeout(() => {
            armed = 0;
            self.textContent = 'Remove';
            delete self.dataset.armed;
          }, 5000);
        }),
      );
    }
    item.append(head, message, actions);
    return item;
  };

  const showCounts = (counts: Page['counts']): void => {
    for (const [name, section] of sections) {
      const n = counts[name];
      if (section.count && typeof n === 'number') section.count.textContent = `(${n})`;
    }
  };

  const show = (name: Status, page: Page, fromTop: boolean): void => {
    const section = sections.get(name);
    if (!section) return;
    if (fromTop) {
      section.entries.textContent = '';
      section.oldest = null;
    }
    for (const entry of page.entries) {
      section.entries.append(entryNode(entry, name));
      section.oldest = entry.id;
    }
    if (section.more) section.more.hidden = !page.more;
    if (section.empty) section.empty.hidden = section.entries.children.length > 0;
    showCounts(page.counts);
  };

  const fetchList = (withToken: string, name: Status, before: number | null): Promise<Reply<Page>> =>
    call<Page>(withToken, 'GET', `?status=${name}&limit=${PAGE_SIZE}${before === null ? '' : `&before=${before}`}`);

  /** Loads one list: from the top, or the next page below what is on screen. false: it was refused. */
  const loadList = async (name: Status, fromTop: boolean): Promise<boolean> => {
    const section = sections.get(name);
    if (!section || !token) return false;
    const reply = await fetchList(token, name, fromTop ? null : section.oldest);
    if (!reply.ok) {
      refused(reply.error);
      return false;
    }
    show(name, reply.data, fromTop);
    return true;
  };

  // One request after the other, never side by side: each one holds a place in the server's count of token tries
  // until it has been answered.
  const loadAll = async (): Promise<boolean> => {
    for (const name of sections.keys()) if (!(await loadList(name, true))) return false;
    return true;
  };

  const unlock = async (candidate: string, byHand: boolean): Promise<void> => {
    if (busy) return;
    setBusy(true);
    say(status, TEXT.checking, 'busy');
    const first = await fetchList(candidate, 'pending', null);
    if (!first.ok) {
      setBusy(false);
      refused(first.error === 'not_found' || first.error === 'failed' ? 'failed' : first.error);
      return;
    }
    token = candidate;
    keep(token);
    input.value = '';
    login.hidden = true;
    if (lock) lock.hidden = false;
    lists.hidden = false;
    root.dataset.state = 'open';
    show('pending', first.data, true);
    let ok = true;
    for (const name of sections.keys()) if (name !== 'pending' && ok) ok = await loadList(name, true);
    setBusy(false);
    if (!ok) return;
    say(status, TEXT.open, 'ok');
    // The form the owner was typing in is gone now; put the focus on the first list instead of nowhere.
    if (byHand) sections.get('pending')?.title?.focus({ preventScroll: true });
  };

  const act = async (id: number, action: Action, list: Status): Promise<void> => {
    if (busy || !token) return;
    const section = sections.get(list);
    const index = section ? Array.from(section.entries.children).findIndex((node) => (node as HTMLElement).dataset.id === String(id)) : -1;
    setBusy(true);
    const reply = await call<{ status: string }>(token, 'POST', '', { id, action });
    if (!reply.ok && reply.error !== 'not_found') {
      setBusy(false);
      refused(reply.error);
      return;
    }
    const ok = await loadAll();
    setBusy(false);
    if (!ok) return;
    say(status, reply.ok ? TEXT[action] : TEXT.gone, reply.ok ? 'ok' : 'error');
    // The entry has left this list. Put the focus on what took its place, or on the list's title.
    const next = section?.entries.children[Math.min(Math.max(index, 0), (section?.entries.children.length ?? 1) - 1)];
    (next?.querySelector<HTMLElement>('button') ?? section?.title)?.focus({ preventScroll: true });
  };

  login.addEventListener('submit', (event) => {
    event.preventDefault();
    const typed = input.value.trim();
    if (typed) void unlock(typed, true);
  });
  lock?.addEventListener('click', () => {
    forget();
    lockUp();
    say(status, TEXT.locked);
    input.focus({ preventScroll: true });
  });

  // The page arrives with the field switched off, so nothing can be typed before this script is listening.
  input.disabled = false;
  openButton.disabled = false;
  const kept = recall();
  if (kept) void unlock(kept, false);
}
