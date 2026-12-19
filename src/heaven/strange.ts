// The parts of the machine that are meant to be a little confusing: a lamp that insists, a button that offers a
// browser from 1997, a link that goes somewhere else each time. All of it is harmless, and none of it touches the
// three things that must stay clear: the posts, the link directory and EXIT.
// Everything written here is the machine talking. Nothing is in the site owner's voice.
import { openWindow } from './windows';
import { go } from './nav';

/** URGENT: one message is always waiting. */
export function urgent(opener: Element | null) {
  openWindow({
    id: 'urgent',
    title: 'Urgent',
    kind: 'warning',
    opener,
    icon: '/heaven/ui/icons/mailbox-world-16.png',
    text: '1 urgent message is waiting.',
    stubborn: 'This window cannot be closed until the message has been read.\n\n(It can. Press the X again.)',
    buttons: [
      { label: 'Read it', reply: 'The message reads:\n\n"Nothing is urgent."' },
      { label: 'Later', reply: 'It will still be urgent later.\nThat is how urgent works.' },
    ],
    onClose: () => document.querySelector('.urgent')?.classList.add('seen'),
  });
}

/** The "Netscape Now!" button in the tray. */
export function netscape(opener: Element | null) {
  openWindow({
    id: 'netscape',
    title: 'Netscape Now!',
    kind: 'question',
    opener,
    icon: '/heaven/ui/icons/world-16.png',
    text: 'This page is best viewed with Netscape Navigator 4.0.\n\nDownload it now? (12 MB, about 56 minutes at 28.8 kbps)',
    buttons: [
      { label: 'Yes', reply: 'Download complete.\nNothing was downloaded.' },
      { label: 'No', reply: 'Understood. The page will be viewed with whatever you have.' },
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
  text.textContent = [
    'six keys. one screen.',
    'ENTER reads on.',
    'LR is the plain version.',
    'snd stops the clicks.',
    'EXIT is the way out. always.',
    'the rest is decoration.',
  ].join('\n');
  openWindow({
    id: 'readme',
    title: 'heaven.txt - Notepad',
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
