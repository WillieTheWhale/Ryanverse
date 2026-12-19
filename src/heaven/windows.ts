// Small windows that open on top of the machine, in the Windows 98 or Windows XP look.
// They are not modal: the page behind stays usable, as with real pop-ups. Escape closes the one in front.
import { sound } from './sfx';

export type Look = '98' | 'xp';
export type Kind = 'error' | 'warning' | 'question' | 'info';
export interface Btn {
  label: string;
  /** What the window says after this button. The buttons then become a single OK. */
  reply?: string;
  /** Runs when pressed. Return false to keep the window open. */
  act?: () => void | false;
}
export interface WinOpts {
  /** A window with the same id is brought to the front instead of opened twice. */
  id?: string;
  title: string;
  look?: Look;
  kind?: Kind | null;
  text?: string;
  image?: { src: string; alt: string } | null;
  /** Extra content under the text. */
  node?: Node | null;
  buttons?: Btn[];
  width?: number;
  /** Small picture in the title bar (16 x 16). */
  icon?: string;
  /** Focus returns here when the window closes. */
  opener?: Element | null;
  /** What the window says the first time someone presses its X. The second press closes it. */
  stubborn?: string;
  onClose?: () => void;
  /** Opens without taking the focus and without a sound: for a window that is simply there on arrival. */
  quiet?: boolean;
  /** No row of buttons: the X is the only way to close it. */
  bare?: boolean;
  /** Where to put it (window coordinates of its top left corner). Default: over the screen. */
  at?: (width: number, height: number) => { x: number; y: number };
}
export interface Win { el: HTMLElement; close(): void; say(text: string): void }

export const ICON: Record<Kind, string> = {
  error: '/heaven/ui/icons/msg-error-32.png',
  warning: '/heaven/ui/icons/msg-warning-32.png',
  question: '/heaven/ui/icons/msg-question-32.png',
  info: '/heaven/ui/icons/msg-information-32.png',
};
const SOUND: Record<Kind, string> = { error: 'dialog-error', warning: 'dialog-warning', question: 'dialog-question', info: 'dialog-info' };

const open = new Map<string, Win>();
const stack: Win[] = [];
let z = 1, serial = 0, xp: Promise<void> | null = null;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

/** The XP stylesheet is large, so it is fetched the first time it is needed (and warmed when the page is idle). */
export function loadXp(): Promise<void> {
  xp ??= new Promise((done) => {
    const link = el('link');
    link.rel = 'stylesheet';
    link.href = '/heaven/ui/wxp.css';
    link.onload = link.onerror = () => done();
    document.head.append(link);
  });
  return xp;
}

function front(w: Win) {
  w.el.style.zIndex = String(++z);
  const i = stack.indexOf(w);
  if (i >= 0) stack.splice(i, 1);
  stack.push(w);
  for (const other of stack) other.el.querySelector('.title-bar')?.classList.toggle('inactive', other !== w);
}

export function openWindow(o: WinOpts): Win {
  const had = o.id ? open.get(o.id) : undefined;
  if (had) { front(had); had.el.focus({ preventScroll: true }); return had; }

  const layer = document.getElementById('windows')!;
  const look = o.look ?? '98';
  const n = ++serial;
  const root = el('section', `win ${look === 'xp' ? 'wxp' : 'w98'}`);
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-labelledby', `win-t${n}`);
  root.tabIndex = -1;
  if (o.width) root.style.setProperty('--ww', `${o.width}px`);

  const frame = el('div', 'window');
  const bar = el('div', 'title-bar');
  const title = el('div', 'title-bar-text');
  title.id = `win-t${n}`;
  if (o.icon) { const i = el('img'); i.src = o.icon; i.alt = ''; i.width = i.height = 16; title.append(i); }
  title.append(o.title);
  const controls = el('div', 'title-bar-controls');
  const x = el('button');
  x.type = 'button';
  x.setAttribute('aria-label', 'Close');
  controls.append(x);
  bar.append(title, controls);

  const body = el('div', 'window-body');
  const row = el('div', 'dlg-row');
  if (o.kind) { const i = el('img'); i.src = ICON[o.kind]; i.alt = o.kind; i.width = i.height = 32; row.append(i); }
  const msg = el('p', 'dlg-msg', o.text ?? '');
  msg.setAttribute('aria-live', 'polite');
  row.append(msg);
  if (o.image) { const i = el('img', 'win-pic'); i.src = o.image.src; i.alt = o.image.alt; body.append(i); }
  if (o.text || o.kind) body.append(row);
  if (o.node) body.append(o.node);
  const btns = el('div', 'dlg-btns');
  body.append(btns);
  frame.append(bar, body);
  root.append(frame);

  let closed = false, pressedX = false;
  const opener = (o.opener ?? document.activeElement) as HTMLElement | null;
  const win: Win = {
    el: root,
    say(text) { msg.textContent = text; if (!row.isConnected) body.insertBefore(row, btns); },
    close() {
      if (closed) return;
      closed = true;
      root.remove();
      if (o.id) open.delete(o.id);
      const i = stack.indexOf(win);
      if (i >= 0) stack.splice(i, 1);
      const next = stack[stack.length - 1];
      if (next) front(next);
      sound('window-close');
      o.onClose?.();
      if (opener?.isConnected) opener.focus({ preventScroll: true }); else next?.el.focus({ preventScroll: true });
    },
  };

  const setButtons = (list: Btn[]) => {
    btns.replaceChildren();
    list.forEach((b, i) => {
      const btn = el('button', i === 0 ? 'default' : '', b.label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        sound('key-press');
        if (b.act?.() === false) return;
        if (b.reply) {
          win.say(b.reply);
          setButtons([{ label: 'OK' }]);
          (btns.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
        } else win.close();
      });
      btns.append(btn);
    });
  };
  if (o.bare) btns.remove(); else setButtons(o.buttons?.length ? o.buttons : [{ label: 'OK' }]);

  x.addEventListener('click', () => {
    if (o.stubborn && !pressedX) { pressedX = true; win.say(o.stubborn); sound('dialog-error'); return; }
    win.close();
  });
  root.addEventListener('pointerdown', () => front(win));
  root.addEventListener('focusin', () => front(win));

  // drag by the title bar; the window never leaves the browser window entirely
  let wx = 0, wy = 0;
  const place = () => {
    const w = root.offsetWidth || 300;
    wx = Math.min(Math.max(wx, 40 - w), innerWidth - 40);
    wy = Math.min(Math.max(wy, 0), innerHeight - 24);
    root.style.setProperty('--wx', `${Math.round(wx)}px`);
    root.style.setProperty('--wy', `${Math.round(wy)}px`);
  };
  bar.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button')) return;
    const x0 = e.clientX - wx, y0 = e.clientY - wy;
    bar.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => { wx = ev.clientX - x0; wy = ev.clientY - y0; place(); };
    const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
    bar.addEventListener('pointercancel', up);
  });

  const show = () => {
    if (closed) return;
    layer.append(root);
    // over the screen, a little above its middle; each further window steps down and right
    const scr = document.getElementById('screen')!.getBoundingClientRect();
    const box = scr.width > 80 && scr.bottom > 0 && scr.top < innerHeight ? scr : new DOMRect(0, 0, innerWidth, innerHeight);
    const step = (stack.length % 6) * 22;
    wx = box.left + (box.width - root.offsetWidth) / 2 + step;
    wy = Math.max(8, box.top + Math.min(box.height, innerHeight) * 0.2) + step;
    const spot = o.at?.(root.offsetWidth, root.offsetHeight);
    if (spot) { wx = spot.x; wy = spot.y; }
    place();
    if (o.quiet) { root.style.zIndex = String(++z); stack.unshift(win); return; }
    front(win);
    ((btns.firstElementChild as HTMLElement | null) ?? root).focus({ preventScroll: true });
    sound(o.kind ? SOUND[o.kind] : 'window-open');
  };
  if (o.id) open.set(o.id, win);
  if (look === 'xp') loadXp().then(show); else show();
  return win;
}

/** Wires a dialog that is set into a post (see blocks/Dialog.astro): its buttons answer back. */
export function wireDialog(dlg: HTMLElement) {
  if (dlg.dataset.wired) return;
  dlg.dataset.wired = '1';
  const msg = dlg.querySelector<HTMLElement>('.dlg-msg')!;
  const btns = dlg.querySelector<HTMLElement>('.dlg-btns')!;
  const first = { text: msg.textContent ?? '', html: btns.innerHTML };
  const kind = (dlg.dataset.kind as Kind) || 'info';
  const bind = () => {
    for (const b of btns.querySelectorAll<HTMLButtonElement>('button')) {
      b.addEventListener('click', () => {
        const reply = b.dataset.reply;
        if (b.dataset.back !== undefined || !reply) {
          msg.textContent = first.text;
          btns.innerHTML = first.html;
          bind();
          sound('key-press');
        } else {
          msg.textContent = reply;
          btns.replaceChildren(Object.assign(el('button', 'default', 'OK'), { type: 'button' }));
          (btns.firstElementChild as HTMLElement).dataset.back = '';
          bind();
          sound(SOUND[kind]);
        }
        (btns.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
      });
    }
  };
  bind();
  // the X rolls the dialog up to its title bar, and back
  dlg.querySelector<HTMLButtonElement>('.title-bar-controls button')?.addEventListener('click', (e) => {
    const shut = dlg.classList.toggle('shut');
    (e.currentTarget as HTMLElement).setAttribute('aria-label', shut ? 'Open again' : 'Close');
    sound(shut ? 'window-close' : 'window-open');
  });
}

addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !stack.length) return;
  const inside = (document.activeElement as Element | null)?.closest?.('.win');
  (stack.find((w) => w.el === inside) ?? stack[stack.length - 1]).close();
  e.preventDefault();
});
