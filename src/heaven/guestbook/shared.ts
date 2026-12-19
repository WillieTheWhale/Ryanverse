// Small pieces used by both guestbook.ts and admin.ts.
// Everything a visitor wrote reaches the page as a text node (textContent, append(string)) or through setAttribute.
// Nothing here or in those two files ever uses innerHTML, so "<img onerror=...>" in a name is just those characters.

export interface Avatar {
  id: string;
  src: string;
  alt: string;
  /** Optional size in pixels, set as width and height so the row does not jump when the image arrives. */
  w?: number;
  h?: number;
}

export interface Entry {
  id: number;
  name: string;
  message: string;
  site: string;
  avatar: string;
  created_at: string;
  status?: string;
}

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** The pictures the component was given (data-avatars on its outer element), by id. */
export function readAvatars(root: HTMLElement): Map<string, Avatar> {
  const known = new Map<string, Avatar>();
  try {
    const list: unknown = JSON.parse(root.dataset.avatars || '[]');
    if (Array.isArray(list)) {
      for (const item of list as Partial<Avatar>[]) {
        if (item && typeof item.id === 'string' && typeof item.src === 'string') {
          known.set(item.id, { id: item.id, src: item.src, alt: typeof item.alt === 'string' ? item.alt : '', w: item.w, h: item.h });
        }
      }
    }
  } catch {
    /* no pictures then */
  }
  return known;
}

/** The picture an entry asked for, or null when the page does not have one by that id. */
export function avatarImage(known: Map<string, Avatar>, id: string): HTMLImageElement | null {
  const avatar = known.get(id);
  if (!avatar) return null;
  const img = make('img', 'gb-avatar');
  img.src = avatar.src;
  img.alt = avatar.alt;
  if (Number.isFinite(avatar.w) && Number.isFinite(avatar.h)) {
    img.width = avatar.w as number;
    img.height = avatar.h as number;
  }
  return img;
}

/** A visitor's site as a URL, but only when it is an http or https address. */
export function webAddress(text: string): URL | null {
  if (!text) return null;
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

/** Puts a message into an element as text, with a <br> where the visitor made a line break. */
export function fillWithLines(target: HTMLElement, text: string): void {
  target.textContent = '';
  text.split('\n').forEach((line, i) => {
    if (i > 0) target.append(document.createElement('br'));
    target.append(line);
  });
}

export function timeNode(iso: string, withTime = false): HTMLTimeElement {
  const node = make('time', 'gb-date');
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    node.textContent = iso;
    return node;
  }
  node.dateTime = date.toISOString();
  const lang = document.documentElement.lang || undefined;
  try {
    node.textContent = new Intl.DateTimeFormat(lang, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(date);
  } catch {
    node.textContent = date.toISOString().slice(0, 10);
  }
  return node;
}

export type Tone = 'info' | 'ok' | 'error' | 'busy';

const pending = new WeakMap<HTMLElement, number>();

/**
 * Writes a status line (an aria-live region). data-tone on the element says what kind of news it is.
 * The same sentence twice in a row is taken away for a moment first, so that screen readers say it again.
 */
export function say(line: HTMLElement | null, text: string, tone: Tone = 'info'): void {
  if (!line) return;
  window.clearTimeout(pending.get(line));
  if (text) line.dataset.tone = tone;
  else delete line.dataset.tone;
  if (line.textContent !== text) {
    line.textContent = text;
    return;
  }
  if (!text) return;
  line.textContent = '';
  pending.set(line, window.setTimeout(() => { line.textContent = text; }, 60));
}
