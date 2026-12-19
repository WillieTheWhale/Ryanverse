// player.ts: the machine's music player. One audio element and one state for the whole page; the two decks
// in the bay and the one-row player on the phone are views of it (Player.astro draws them).
//
//   initPlayer(root)   binds one view. Call it once for each [data-player] element. The page is never reloaded
//                      while the visitor reads, so nothing here waits for a page load and nothing is torn down.
//
// What it promises:
// - Nothing is fetched and nothing sounds until the visitor presses a key of the player.
// - Track, position and volume are kept in sessionStorage ("rp-player"), so after a reload the display shows
//   where the music was. It starts again only when Play is pressed.
// - What it does is said in words: document gets an "rp:say" event (the machine's status line shows it), and
//   a hidden status element says the important ones to screen readers.
// - While Winamp is open (winamp.ts) the decks hand over: they go quiet and show "playing in winamp".

import { tracks, clock, type Track } from './tracks';

type State = 'stopped' | 'loading' | 'playing' | 'paused' | 'away';
export interface Place { index: number; time: number; volume: number }

const KEY = 'rp-player';
const last = tracks.length - 1;
const two = (n: number) => String(n).padStart(2, '0');
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const name = (t: Track) => `${t.title} by ${t.artist}`;
/** The line that scrolls past: number, title, artist, then the credit the licence asks for. */
const tapeLine = (t: Track, i: number) =>
  `${two(i + 1)}. ${t.title} - ${t.artist} *** ${t.album}${t.year ? `, ${t.year}` : ''} *** ${t.licence}${t.changed ? ` (${t.changed})` : ''}`;
const spoken = (s: number) => `${Math.floor(s / 60)} min ${Math.floor(s % 60)} s`;

let audio: HTMLAudioElement | undefined;
let live: HTMLElement | undefined;
let index = 0;        // the track on the deck
let time = 0;         // where it is, in seconds
let volume = 0.8;     // 0 to 1
let state: State = 'stopped';
let held = -1;        // which track the audio element holds; -1 when it holds nothing
let startAt = 0;      // where to begin once the file can be sought
let wanted = false;   // the visitor asked for sound and has not taken it back
let saved = 0;
let takeSession = () => {};
// Every bound view. The machine swaps the screen's content without a reload, so a view inside the screen (the
// tape list on the music page) can leave the document: it is dropped here then, and bound again if it returns.
const views: { root: HTMLElement; paint: () => void }[] = [];
const draw = () => {
  for (let i = views.length - 1; i >= 0; i--) {
    if (views[i].root.isConnected) views[i].paint(); else views.splice(i, 1);
  }
};
const going = () => state === 'playing' || state === 'loading';

/** Says what the player did: on the machine's status line, and (with `aloud`) to screen readers. */
function say(text: string, aloud = false) {
  document.dispatchEvent(new CustomEvent('rp:say', { detail: text }));
  if (aloud && live) live.textContent = text;
}

function save() {
  saved = Date.now();
  try { sessionStorage.setItem(KEY, JSON.stringify({ i: index, t: Math.floor(time), v: volume })); } catch { /* private mode */ }
}

/** Length of the track on the deck: the file's own once it is known, the listed one before. */
const length = () => (held === index && audio && isFinite(audio.duration) && audio.duration > 0 ? audio.duration : tracks[index].seconds);

function set(next: State) {
  state = next;
  const ms = navigator.mediaSession;
  if (ms && next !== 'away') ms.playbackState = going() ? 'playing' : next === 'paused' ? 'paused' : 'none';
  draw();
}

function setup() {
  if (audio) return;
  try {
    const m = JSON.parse(sessionStorage.getItem(KEY) || 'null') as { i?: number; t?: number; v?: number } | null;
    if (m) {
      index = clamp(Math.floor(Number(m.i)) || 0, 0, last);
      time = clamp(Number(m.t) || 0, 0, tracks[index].seconds - 1);
      volume = clamp(typeof m.v === 'number' ? m.v : 0.8, 0, 1);
      if (time > 0) state = 'paused';
    }
  } catch { /* nothing remembered */ }

  const a = (audio = document.createElement('audio'));
  a.id = 'rp-audio';
  a.preload = 'none';
  a.volume = volume;
  document.body.append(a);

  live = document.createElement('p');
  live.id = 'rp-player-says';
  live.setAttribute('role', 'status');
  live.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  document.body.append(live);

  a.addEventListener('loadedmetadata', () => {
    if (startAt > 0) { try { a.currentTime = Math.min(startAt, a.duration - 1); } catch { /* it starts from the top */ } }
    startAt = 0;
    draw();
  });
  a.addEventListener('playing', () => { if (wanted) set('playing'); });
  a.addEventListener('waiting', () => { if (wanted && state === 'playing') set('loading'); });
  a.addEventListener('pause', () => {
    // the browser, a headset key or the system can pause it too; the end of a track is not a pause
    if (a.ended || !going()) return;
    wanted = false;
    set('paused');
    save();
  });
  a.addEventListener('timeupdate', () => {
    if (held !== index || startAt > 0 || !going()) return;
    time = a.currentTime;
    if (Date.now() - saved > 2000) { save(); position(); }
    draw();
  });
  a.addEventListener('ended', () => {
    if (index < last) { cue(index + 1, true); return; }
    cue(0, false);
    say('player: end of the tape. stopped.', true);
  });
  a.addEventListener('error', () => {
    if (held < 0) return;
    drop();
    set(time > 0 ? 'paused' : 'stopped');
    say(`player: cannot read ${tracks[index].title}.`, true);
  });

  // keys on a headset or keyboard, and the system's own media panel
  const ms = navigator.mediaSession;
  if (ms) {
    const on = (action: MediaSessionAction, fn: MediaSessionActionHandler) => { try { ms.setActionHandler(action, fn); } catch { /* not offered here */ } };
    takeSession = () => {
      on('play', play);
      on('pause', pause);
      on('stop', stop);
      on('previoustrack', previous);
      on('nexttrack', next);
      on('seekto', (d) => { if (d.seekTime != null) seek(d.seekTime); });
      on('seekbackward', (d) => seek(time - (d.seekOffset || 10)));
      on('seekforward', (d) => seek(time + (d.seekOffset || 10)));
    };
    takeSession();
  }
  addEventListener('pagehide', save);
}

/** Tells the system's media panel where the track is. */
function position() {
  const ms = navigator.mediaSession;
  if (!ms || state === 'away') return;
  try { ms.setPositionState({ duration: length(), position: clamp(time, 0, length()), playbackRate: 1 }); } catch { /* older browsers */ }
}
function describe() {
  const ms = navigator.mediaSession, t = tracks[index];
  if (ms && 'MediaMetadata' in window) ms.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album });
}

/** Lets go of the file, so the browser stops fetching it. */
function drop() {
  const a = audio!;
  wanted = false;
  held = -1;
  startAt = 0;
  a.pause();
  a.removeAttribute('src');
  a.load();
}

/** Starts the track on the deck from `time`. Always called from inside a press, or to carry on to the next track. */
function start() {
  const a = audio!, t = tracks[index];
  const cold = held !== index;
  if (cold) {
    a.src = t.file;
    held = index;
    startAt = time;
  }
  wanted = true;
  a.volume = volume;
  set('loading');
  describe();
  say(time > 1 ? `playing on from ${clock(time)}: ${name(t)}` : `now playing: ${name(t)}`, cold);
  a.play()?.catch((err: Error) => {
    if (err.name === 'AbortError' || !wanted) return;      // overtaken by stop, pause or another track
    wanted = false;
    set(time > 0 ? 'paused' : 'stopped');
    if (err.name === 'NotAllowedError') say('player: the browser wants another press of play.', true);
  });
}

function play() { if (state !== 'away' && !going()) start(); }

function pause() {
  if (!going()) return;
  wanted = false;
  audio!.pause();
  set('paused');
  save();
  say(`paused at ${clock(time)}: ${tracks[index].title}`);
}

function stop() {
  if (state === 'away') return;
  drop();
  time = 0;
  set('stopped');
  save();
  say('stopped.');
}

/** Puts a track on the deck at its start. With `go` it plays; otherwise it waits for Play. */
function cue(i: number, go: boolean) {
  index = (i + tracks.length) % tracks.length;
  time = 0;
  if (go) { start(); save(); return; }
  drop();
  set('stopped');
  save();
  say(`cued: ${name(tracks[index])}`, true);
}
const next = () => { if (state !== 'away') cue(index + 1, going()); };
/** Like a CD player: back to the start of the track, or to the one before if it has only just begun. */
const previous = () => { if (state === 'away') return; if (time > 3) seek(0); else cue(index - 1, going()); };

function seek(to: number) {
  if (state === 'away') return;
  const a = audio!;
  time = clamp(to, 0, Math.max(0, length() - 1));
  if (held === index && a.readyState > 0) { try { a.currentTime = time; } catch { startAt = time; } }
  else startAt = time;
  if (state === 'stopped' && time > 0) state = 'paused';
  save();
  position();
  draw();
  say(`position: ${clock(time)} of ${clock(length())}`);
}

function loud(v: number) {
  volume = clamp(v, 0, 1);
  audio!.volume = volume;
  save();
  draw();
  say(`volume: ${Math.round(volume * 100)}`);
}

/** A press on a playlist row. */
function pick(i: number) {
  if (state === 'away') return;
  if (i !== index) cue(i, true);
  else if (!going()) start();
  else say(`now playing: ${name(tracks[index])}`);
}

function winamp() {
  if (state === 'away') { void import('./winamp').then((m) => m.closeWinamp()); return; }
  say('winamp: loading the real thing.');
  import('./winamp').then((m) => m.launchWinamp()).catch(() => say('winamp: it would not load.', true));
}

/* ------------------------------------------------------------------ hand-over to Winamp (used by winamp.ts) */

/** What is on the deck now, and whether it is playing. Changes nothing. */
export function onDeck(): Place & { playing: boolean } {
  setup();
  return { index, time, volume, playing: going() };
}
/** Winamp takes the music: the decks go quiet. Returns what was on the deck and whether it was playing. */
export function handOver(): Place & { playing: boolean } {
  const was = onDeck();
  if (state !== 'away') {
    wanted = false;
    audio!.pause();
    set('away');
    say('playing in winamp. the decks are resting.', true);
  }
  return was;
}
/** While Winamp plays it reports where it is, so that a reload finds the same place. */
export function follow(at: Place) {
  if (state !== 'away') return;
  const was = index;
  index = clamp(Math.round(at.index), 0, last);
  time = Math.max(0, at.time);
  volume = clamp(at.volume, 0, 1);
  if (Date.now() - saved > 2000) save();
  if (index !== was) { describe(); draw(); }      // the playlist's mark follows Winamp's track
}
/** Winamp has closed: the decks have the music again, paused where Winamp left it. Nothing starts by itself. */
export function takeBack(at?: Place) {
  if (state !== 'away') return;
  if (at) follow(at);
  drop();
  audio!.volume = volume;
  takeSession();
  describe();
  set(time > 0 ? 'paused' : 'stopped');
  save();
  say(time > 0 ? `winamp closed. paused at ${clock(time)}: press play to go on.` : 'winamp closed. the decks have the music again.', true);
}
/** True while Winamp has the music. */
export const isAway = () => state === 'away';

/* ------------------------------------------------------------------ views */

const bound = new WeakMap<HTMLElement, () => void>();

export function initPlayer(root: HTMLElement): { stop(): void } {
  const api = { stop: () => { if (state === 'away') void import('./winamp').then((m) => m.closeWinamp()); else if (audio) stop(); } };
  if (!root) return api;
  const known = bound.get(root);
  if (known) {
    // bound before: if it had left the document and is back, it is painted again; its keys are still wired
    if (!views.some((v) => v.root === root)) { views.push({ root, paint: known }); known(); }
    return api;
  }
  setup();

  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel);
  const all = <T extends Element>(sel: string) => [...root.querySelectorAll<T>(sel)];
  const digits = all<SVGElement>('.dg'), timeText = digits.length ? null : $('.time');
  const txt = $('.tape .txt'), rep = $('.tape .rep'), run = $('.tape .run');
  const seekEl = $<HTMLInputElement>('.seek'), volEl = $<HTMLInputElement>('.vol input');
  const no = $('.trk .no'), len = $('.trk .len');
  const list = $('.list2 ol');
  let scrubbing = false, shownLine = '', shownTime = '', shownState = '';

  // the playlist rows are links to the files until now; from here each one is a button
  const rows = all<HTMLAnchorElement>('.list2 a[data-i]').map((link) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.i = link.dataset.i;
    b.title = link.title;
    b.dataset.say = `play: ${link.querySelector('.t')?.textContent ?? ''}`;
    b.append(...link.childNodes);
    link.replaceWith(b);
    return b;
  });
  const buttons = all<HTMLButtonElement>('button');

  // the deck's own noises: part of the machine's interface sounds, so its sound switch silences them too
  const sfx = (what: string) => { void import('../sounds').then((m) => m.sound(what)).catch(() => {}); };

  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button');
    if (!b || b.disabled) return;
    if (b.dataset.i) { sfx('tape-clunk'); pick(Number(b.dataset.i)); return; }
    switch (b.dataset.act) {
      case 'play': if (!going()) { sfx(held < 0 ? 'cd-spinup' : 'tape-clunk'); start(); } break;
      case 'pause': sfx('tape-clunk'); if (going()) pause(); else if (state === 'paused') start(); break;
      case 'toggle': sfx(going() || held >= 0 ? 'tape-clunk' : 'cd-spinup'); if (going()) pause(); else start(); break;
      case 'stop': sfx('tape-clunk'); stop(); break;
      case 'prev': sfx('tape-clunk'); previous(); break;
      case 'next': sfx('tape-clunk'); next(); break;
      case 'winamp': sfx('key-press'); winamp(); break;
    }
  });

  if (seekEl) {
    // dragging shows the time under the thumb and seeks on release; the keyboard seeks at once, 5 s a step
    const commit = () => { if (scrubbing) { scrubbing = false; seek(Number(seekEl.value)); } };
    seekEl.addEventListener('input', () => { scrubbing = true; paint(); });
    for (const type of ['change', 'pointerup', 'pointercancel', 'blur']) seekEl.addEventListener(type, commit);
    seekEl.addEventListener('keydown', (e) => {
      const step = ({ ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 } as Record<string, number>)[e.key];
      const to = e.key === 'Home' ? 0 : e.key === 'End' ? length() - 5 : step ? time + step : null;
      if (to === null || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      scrubbing = false;
      seek(to);
    });
  }
  volEl?.addEventListener('input', () => loud(Number(volEl.value) / 100));

  function paint() {
    const t = tracks[index], away = state === 'away';

    // the display: time, and the sliders that follow it
    const at = scrubbing && seekEl ? Number(seekEl.value) : time;
    const max = Math.floor(length());
    const text = away ? '--:--' : clock(at, true);
    if (`${text}/${max}` !== shownTime) {
      shownTime = `${text}/${max}`;
      digits.forEach((d, i) => d.setAttribute('data-n', text.replace(':', '')[i]));
      if (timeText) timeText.textContent = away ? '--:--' : clock(at);
      if (seekEl) {
        seekEl.max = String(max);
        if (!scrubbing) seekEl.value = String(Math.floor(at));
        seekEl.style.setProperty('--p', `${max ? (Number(seekEl.value) / max) * 100 : 0}%`);
        seekEl.setAttribute('aria-valuetext', `${spoken(at)} of ${spoken(max)}`);
      }
    }
    if (volEl) {
      const v = String(Math.round(volume * 100));
      if (volEl.style.getPropertyValue('--p') !== `${v}%`) {
        volEl.value = v;
        volEl.style.setProperty('--p', `${v}%`);
        volEl.setAttribute('aria-valuetext', `${v} percent`);
      }
    }

    // the track on the deck
    const line = away ? 'Playing in Winamp' : tapeLine(t, index);
    if (`${index} ${line}` !== shownLine) {
      shownLine = `${index} ${line}`;
      if (txt) txt.textContent = line;
      if (rep) rep.textContent = ` *** ${line}`;
      if (run) {
        // the scroll moves one character at a time and starts again from the beginning of the new line
        run.style.setProperty('--n', String(line.length + 5));
        run.style.animationName = 'none'; void run.offsetWidth; run.style.animationName = '';
      }
      if (no) no.textContent = two(index + 1);
      if (len) len.textContent = clock(t.seconds);
      rows.forEach((b, i) => { if (i === index) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      const row = rows[index];
      if (row && list && row.offsetParent === list) {
        // keep the current row in sight by moving the list only, never the page
        if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
        else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
      }
    }

    // the keys
    if (state !== shownState) {
      shownState = state;
      root.dataset.state = state;
      for (const b of buttons) {
        const act = b.dataset.act;
        b.disabled = away && act !== 'winamp';
        if (act === 'play') b.setAttribute('aria-pressed', String(going()));
        if (act === 'pause') b.setAttribute('aria-pressed', String(state === 'paused'));
        if (act === 'winamp') b.setAttribute('aria-pressed', String(away));
        if (act === 'toggle') { b.setAttribute('aria-label', going() ? 'Pause' : 'Play'); b.dataset.say = going() ? 'pause' : 'play'; }
      }
      if (seekEl) seekEl.disabled = away;
      if (volEl) volEl.disabled = away;
    }
  }

  bound.set(root, paint);
  views.push({ root, paint });
  paint();
  return api;
}
