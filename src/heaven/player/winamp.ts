// winamp.ts: "the real thing". launchWinamp() opens Webamp (Winamp 2 rebuilt for the browser, MIT, by Jordan
// Eldredge) as floating windows above the machine, with the same eight tracks and five skins to choose from.
//
// - Webamp is fetched only when this is called. The smallest build is used ("webamp/lazy": no Milkdrop, no
//   bundled zip or tag reader). Skins are unpacked by the few lines below with the browser's own inflate, and
//   the tracks carry their titles and lengths, so the tag reader is never needed.
// - Everything comes from this site: the skins are in /heaven/skins/, the music in /heaven/audio/.
// - While it is open the machine's own decks hand over (player.ts); when it closes they take the music back,
//   paused where Winamp left it.
// - Webamp's own hotkeys listen to the whole page (arrow keys would seek while a post is being scrolled, and
//   letters typed anywhere outside a field would be commands), so they are off. The keys below work only
//   while one of Winamp's windows has the focus, and never from a form field.
// - Under 860 px wide (the phone layout) there is no Winamp: launchWinamp() says so and returns.

import type Webamp from 'webamp/lazy';
import { tracks } from './tracks';
import { onDeck, handOver, follow, takeBack, isAway } from './player';

/** The skins on offer, the one the machine starts with first. All are served from /heaven/skins/. */
export const skins = [
  { url: '/heaven/skins/dark-blue-eyup.wsz', name: 'Dark Blue' },
  { url: '/heaven/skins/matrix-v1.wsz', name: 'MatriX v1.0' },
  { url: '/heaven/skins/clean-grey.wsz', name: 'Simply Clean Grey' },
  { url: '/heaven/skins/xpamp-silver.wsz', name: 'XPAMP Silver' },
  { url: '/heaven/skins/macosx-aqua.wsz', name: 'Mac OS X Aqua' },
];

const WIDE = 860;
const Z = 95;      // above the machine (1), its small windows (70) and the white of the door (90)
const narrow = () => document.documentElement.clientWidth < WIDE;
const say = (text: string) => document.dispatchEvent(new CustomEvent('rp:say', { detail: text }));
const url = (file: string) => new URL(file, location.href).href;
const files = tracks.map((t) => url(t.file));

let amp: Webamp | undefined;       // one for the life of the page: Webamp cannot be taken down cleanly, so it is reused
let open = false;
let opening: Promise<void> | undefined;
let opener: HTMLElement | null = null;
let current = 0;                    // which of our tracks Winamp is on
let left: { index: number; time: number; volume: number } | undefined;      // where Winamp was when it was asked to close
let ticker = 0;

/* ------------------------------------------------------------------ a zip reader, as much of one as a skin needs
   A .wsz is a zip of small pictures and text files. Webamp asks for JSZip; this stands in for the three calls it
   makes: loadAsync(data), zip.file(/pattern/) and entry.async('blob' | 'uint8array' | 'text'). */
const unzip = {
  async loadAsync(data: Blob | ArrayBuffer | Promise<Blob | ArrayBuffer>) {
    const bytes = new Uint8Array(await new Response(await data).arrayBuffer());
    const view = new DataView(bytes.buffer);
    let end = bytes.length - 22;                                     // the directory's own record is at the very end
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) throw new Error('not a zip file');
    const entries: { name: string; async(kind: string): Promise<Blob | Uint8Array | string> }[] = [];
    let p = view.getUint32(end + 16, true);
    for (let n = view.getUint16(end + 10, true); n > 0 && view.getUint32(p, true) === 0x02014b50; n--) {
      const method = view.getUint16(p + 10, true), size = view.getUint32(p + 20, true), at = view.getUint32(p + 42, true);
      const nameEnd = p + 46 + view.getUint16(p + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(p + 46, nameEnd));
      p = nameEnd + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
      if (name.endsWith('/')) continue;
      let content: Promise<Uint8Array> | undefined;
      const read = () => (content ??= (async () => {
        const from = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
        const packed = bytes.slice(from, from + size);
        if (method === 0) return packed;
        if (method !== 8) throw new Error(`zip method ${method}`);
        return new Uint8Array(await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      })());
      entries.push({
        name,
        async: async (kind) => {
          const b = await read();
          return kind === 'blob' ? new Blob([b as BlobPart]) : kind === 'text' || kind === 'string' ? new TextDecoder().decode(b) : b;
        },
      });
    }
    return { file: (pattern: RegExp) => entries.filter((e) => pattern.test(e.name)) };
  },
};

/* ------------------------------------------------------------------ opening, cueing, closing */

/** Where Winamp's stack of windows is centred: on [data-winamp-here] if the page has one, else beside the bay, else mid-window. */
function anchor() {
  const el = document.createElement('div');
  el.id = 'rp-winamp-at';
  const W = 275, H = 348, pad = 12;
  let x = innerWidth / 2, y = innerHeight / 2;
  const here = document.querySelector('[data-winamp-here]')?.getBoundingClientRect();
  const bay = document.querySelector<HTMLElement>('[data-player="bay"]');
  if (here) { x = here.left + here.width / 2; y = here.top + here.height / 2; }
  else if (bay && bay.offsetParent) { const r = bay.getBoundingClientRect(); x = r.left - 20 - W / 2; y = r.top + r.height / 2; }
  x = Math.max(pad + W / 2, Math.min(innerWidth - pad - W / 2, x));
  y = Math.max(pad + H / 2, Math.min(innerHeight - pad - H / 2, y));
  el.style.cssText = `position:fixed;left:${Math.round(x)}px;top:${Math.round(y)}px;width:0;height:0`;
  document.body.append(el);
  return el;
}

const status = () => amp!.getMediaStatus();
const where = () => ({ index: current, time: amp!.media.timeElapsed(), volume: (amp!.store.getState() as { media: { volume: number } }).media.volume / 100 });
const until = (test: () => boolean, ms: number) => new Promise<boolean>((done) => {
  const t0 = performance.now();
  const check = () => { if (test()) done(true); else if (performance.now() - t0 > ms) done(false); else setTimeout(check, 50); };
  check();
});

/** Puts one of our tracks on Winamp and waits until it can be sought. */
async function load(i: number) {
  const row = amp!.getPlaylistTracks().find((t) => t.url === files[i]);
  if (!row) return false;
  amp!.setCurrentTrack(row.id);          // despite its name it takes the track's id
  current = i;
  return until(() => amp!.media.duration() > 0, 8000);
}

function session() {
  const ms = navigator.mediaSession;
  if (!ms) return;
  const on = (action: MediaSessionAction, fn: MediaSessionActionHandler | null) => { try { ms.setActionHandler(action, fn); } catch { /* not offered here */ } };
  on('play', () => amp!.play());
  on('pause', () => { if (status() === 'PLAYING') amp!.pause(); });
  on('stop', () => amp!.stop());
  on('previoustrack', () => amp!.previousTrack());
  on('nexttrack', () => amp!.nextTrack());
  on('seekto', null); on('seekbackward', null); on('seekforward', null);
}

async function start() {
  const { default: WebampLazy } = await import('webamp/lazy');
  if (!WebampLazy.browserIsSupported()) throw new Error('Webamp does not run in this browser');
  if (narrow()) return;
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  if (!amp) {
    const inflate = 'DecompressionStream' in window;      // without it the built-in skin is used and no others are offered
    amp = new WebampLazy({
      initialSkin: inflate ? { url: skins[0].url } : undefined,
      availableSkins: inflate ? skins : undefined,
      windowLayout: {
        main: { position: { top: 0, left: 0 } },
        equalizer: { position: { top: 116, left: 0 } },
        playlist: { position: { top: 232, left: 0 }, size: { extraHeight: 0, extraWidth: 0 } },
      },
      zIndex: Z,
      enableHotkeys: false,
      enableMediaSession: false,
      requireJSZip: async () => unzip,
      requireMusicMetadata: () => Promise.reject(new Error('the tag reader is not shipped: the playlist already has its titles')),
    } as ConstructorParameters<typeof Webamp>[0]);
    amp.appendTracks(tracks.map((t, i) => ({ url: files[i], duration: t.seconds, metaData: { artist: t.artist, title: t.title, album: t.album } })));
    amp.onTrackDidChange((info) => { const i = info ? files.indexOf(info.url) : -1; if (i >= 0) current = i; });
    amp.onWillClose(() => { if (open) left = where(); });
    amp.onClose(closed);
    await amp.renderWhenReady(anchor());
    document.addEventListener('keydown', keys);
    addEventListener('resize', () => { if (open && narrow()) closeWinamp(); });
  } else {
    amp.reopen();
  }
  open = true;

  // the decks keep playing until Winamp has the same track ready, then hand over in one step
  let was = onDeck();
  await load(was.index);
  if (!open) return;                                         // closed while it was loading
  was = handOver();
  if (was.index !== current) await load(was.index);
  amp.setVolume(Math.round(was.volume * 100));
  if (was.playing || was.time > 0) {
    amp.store.dispatch({ type: 'PAUSE' });                   // "paused", so that play goes on from here and not from 0:00
    amp.seekToTime(was.time);
  }
  if (was.playing) {
    amp.play();
    // a browser may refuse to start sound this long after the press; then Winamp must not claim to be playing
    const from = was.time;
    window.setTimeout(() => { if (open && status() === 'PLAYING' && amp!.media.timeElapsed() < from + 0.05) { amp!.pause(); say('winamp: press play in winamp.'); } }, 1600);
  }
  session();
  clearInterval(ticker);
  ticker = window.setInterval(() => { if (open) follow(where()); }, 1000);
  focusWindow();
  say('winamp: open. keys while it has the focus: z x c v b, arrows, esc.');
}

function closed() {
  if (!open) return;
  open = false;
  clearInterval(ticker);
  const inside = document.activeElement?.closest('#webamp');
  takeBack(left);
  left = undefined;
  if (inside && opener?.isConnected) opener.focus({ preventScroll: true });
}

/** Opens Winamp, or brings it to the keyboard if it is open. Rejects if it could not be loaded. */
export function launchWinamp(): Promise<void> {
  if (narrow()) { say('winamp: needs a wider window. the player here has the same tape.'); return Promise.resolve(); }
  if (open && !opening) { focusWindow(); return Promise.resolve(); }
  return (opening ??= start().catch((err) => { open = false; if (isAway()) takeBack(); throw err; }).finally(() => { opening = undefined; }));
}

/** Closes Winamp. The decks take the music back, paused where Winamp left it. */
export function closeWinamp(): void {
  if (amp && open) amp.close();
}

/** For the test page: what Winamp is doing. */
export const winampStatus = () => (amp && open ? { open: true, status: status(), ...where(), tracks: amp.getPlaylistTracks().length } : { open: false });

/* ------------------------------------------------------------------ keys, only while a Winamp window has the focus */
function focusWindow() {
  // each Winamp window keeps its content in a focusable box; the main window's is the one that takes the keys
  document.querySelector<HTMLElement>('#webamp #main-window [tabindex], #webamp [tabindex]')?.focus({ preventScroll: true });
}
function keys(e: KeyboardEvent) {
  const t = e.target as Element | null;
  if (!open || !amp || e.ctrlKey || e.metaKey || e.altKey || !t?.closest?.('#webamp')) return;
  if (t.closest('input, textarea, select, [contenteditable]')) return;
  const a = amp;
  const act = ({
    z: () => a.previousTrack(), x: () => a.play(), c: () => a.pause(), v: () => a.stop(), b: () => a.nextTrack(),
    arrowleft: () => a.seekBackward(5), arrowright: () => a.seekForward(5),
    arrowup: () => a.setVolume(where().volume * 100 + 2), arrowdown: () => a.setVolume(where().volume * 100 - 2),
    r: () => a.toggleRepeat(), s: () => a.toggleShuffle(),
    escape: () => { if (opener?.isConnected) opener.focus(); else (document.activeElement as HTMLElement | null)?.blur(); },
  } as Record<string, () => void>)[e.key.toLowerCase()];
  if (!act) return;
  e.preventDefault();
  act();
}
