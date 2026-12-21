// The parts of the machine that are meant to be a little confusing: a lamp that insists, a button that offers a
// browser from 1997, a link that goes somewhere else each time. All of it is harmless, and none of it touches the
// three things that must stay clear: the posts, the link directory and EXIT.
// Everything written here is the machine talking. Nothing is in the site owner's voice.
import { openWindow } from './windows';
import { go } from './nav';

/** What the windows say. Ryan can change it in the editor ("Headings and small words (blog)"); Machine.astro passes it on. */
const said = (): Record<string, string> => { try { return JSON.parse(document.getElementById('window-words')!.textContent!); } catch { return {}; } };

/** URGENT: one message is always waiting. */
export function urgent(opener: Element | null) {
  const w = said();
  openWindow({
    id: 'urgent',
    title: 'Urgent',
    kind: 'warning',
    opener,
    icon: '/heaven/ui/icons/mailbox-world-16.png',
    text: w.urgent,
    stubborn: 'This window cannot be closed until the message has been read.\n\n(It can. Press the X again.)',
    buttons: [
      { label: w.urgentRead, reply: w.urgentReply },
      { label: w.urgentLater, reply: w.urgentLaterReply },
    ],
    onClose: () => document.querySelector('.urgent')?.classList.add('seen'),
  });
}

/** The "Netscape Now!" button in the tray. */
export function netscape(opener: Element | null) {
  const w = said();
  openWindow({
    id: 'netscape',
    title: 'Netscape Now!',
    kind: 'question',
    opener,
    icon: '/heaven/ui/icons/world-16.png',
    text: w.netscape,
    buttons: [
      { label: 'Yes', reply: w.netscapeYes },
      { label: 'No', reply: w.netscapeNo },
    ],
  });
}

/** A link that picks its own destination. Its data-doors attribute lists where it may go. */
export function mystery(link: HTMLElement, say: (text: string) => void) {
  const doors = (link.dataset.doors ?? '').split(' ').filter((d) => d && d !== location.pathname);
  if (!doors.length) return false;
  const pick = doors[Math.floor(Math.random() * doors.length)];
  void go(new URL(pick, location.origin)).then(() => say(`you pressed it. this is ${pick}`));
  return true;
}

/** A Notepad window that is simply there on arrival, resting on the right side of the frame. It explains the machine.
 *  Closing it is remembered until the browser is closed. Desk-sized windows only: on a phone it would cover the text. */
export function readme() {
  try { if (sessionStorage.getItem('rp-readme')) return; } catch { return; }
  const slot = document.querySelector('.s-rr2')?.getBoundingClientRect();
  if (!slot || slot.height < 124 || slot.width < 240) return;
  const text = document.createElement('pre');
  text.className = 'np';
  const w = said();
  text.textContent = w.notepad ?? '';
  openWindow({
    id: 'readme',
    title: w.notepadTitle,
    icon: '/heaven/ui/icons/notepad-16.png',
    node: text,
    width: 232,
    quiet: true,
    bare: true,
    at: (w, h) => {
      const r = document.querySelector('.s-rr2')!.getBoundingClientRect();
      return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2 };
    },
    onClose: () => { try { sessionStorage.setItem('rp-readme', '1'); } catch { /* private mode */ } },
  });
}
