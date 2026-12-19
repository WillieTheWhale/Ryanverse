// Interface sounds for the machine: sound('window-open'), setSoundOn(false), isSoundOn().
//
// What this file promises:
// - Nothing is fetched, decoded or played before the visitor's first press or key. A call before that does nothing.
// - A sound is fetched and decoded the first time it is asked for, then kept.
// - At most three sounds start in any one second. A fourth is dropped, not queued.
// - A sound that could not start within 0.6 s of being asked for (slow network, audio still blocked) is dropped:
//   a click that arrives late is worse than no click.
// - On or off is remembered in localStorage under "rp-sound" as the word "on" or "off" (the same words sfx.ts
//   writes). It starts on.
//
// Which file a name plays is decided in sounds.json. Its "set" switches every name at once between the
// period sounds and the openly licensed stand-ins.

import { set, volume, sounds } from './sounds.json';

export type SoundName = keyof typeof sounds;

type Clip = string | { file: string; at?: number; for?: number; fade?: number; gain?: number };

const KEY = 'rp-sound';
const DIR = '/heaven/audio/ui/';
const PER_SECOND = 3;
const TOO_LATE = 600;   // ms

let ctx: AudioContext | undefined;
let pressed = false;
let on: boolean | undefined;
const decoded = new Map<string, Promise<AudioBuffer>>();
const starts: number[] = [];
const live = new Set<AudioBufferSourceNode>();

if (typeof window !== 'undefined') {
  const arm = () => {
    pressed = true;
    removeEventListener('pointerdown', arm, true);
    removeEventListener('keydown', arm, true);
  };
  addEventListener('pointerdown', arm, true);
  addEventListener('keydown', arm, true);
  // another tab switched sound on or off
  addEventListener('storage', (e) => { if (e.key === KEY) { on = e.newValue !== 'off'; if (!on) hush(); } });
}

/** True once the visitor has pressed something on this page (this module may be loaded after the press). */
const armed = () => pressed || !!(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;

/** Room for one more sound this second? If so, it is counted. */
function allow(now: number) {
  while (starts.length && now - starts[0] >= 1000) starts.shift();
  if (starts.length >= PER_SECOND) return false;
  starts.push(now);
  return true;
}

function hush() {
  for (const s of live) { try { s.stop(); } catch { /* already ended */ } }
  live.clear();
}

function load(file: string, c: AudioContext) {
  let p = decoded.get(file);
  if (!p) {
    p = fetch(DIR + file)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
      .then((b) => c.decodeAudioData(b));
    p.catch(() => decoded.delete(file));   // a failed download may be tried again later
    decoded.set(file, p);
  }
  return p;
}

async function play(clip: Clip, asked: number) {
  const o = typeof clip === 'string' ? { file: clip } : clip;
  try {
    const c = (ctx ??= new AudioContext());
    // The browser decides what counts as a press. If it has not let audio start yet, ask once and do not wait long.
    if (c.state !== 'running') await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 250))]);
    const buf = await load(o.file, c);
    const now = performance.now();
    if (c.state !== 'running' || now - asked > TOO_LATE || !isSoundOn() || !allow(now)) return;
    const at = Math.min(o.at ?? 0, buf.duration);
    const len = Math.min(o.for ?? Infinity, buf.duration - at);
    const fade = Math.min(o.fade ?? 0.02, len);
    const level = volume * (o.gain ?? 1);
    const src = c.createBufferSource();
    const gain = c.createGain();
    const t = c.currentTime;
    // a part cut from the middle of a recording starts and ends on a short ramp, so the cut does not click
    gain.gain.setValueAtTime(at ? 0 : level, t);
    if (at) gain.gain.linearRampToValueAtTime(level, t + 0.004);
    gain.gain.setValueAtTime(level, t + Math.max(0.004, len - fade));
    gain.gain.linearRampToValueAtTime(0, t + len);
    src.buffer = buf;
    src.connect(gain).connect(c.destination);
    src.onended = () => live.delete(src);
    live.add(src);
    src.start(t, at, len);
  } catch {
    // a missing file or a browser without Web Audio means silence, never an error on the page
  }
}

/** Play one interface sound. Safe to call anywhere, any number of times: it drops what it should not play. */
export function sound(name: SoundName | (string & {})): void {
  if (typeof window === 'undefined' || !armed() || !isSoundOn()) return;
  const pair = (sounds as Record<string, { period?: Clip; free?: Clip }>)[name];
  const clip = pair && (pair[set as 'period' | 'free'] ?? pair.period ?? pair.free);
  if (!clip) return;
  // cheap refusal here; the real count is taken when the sound starts
  const now = performance.now();
  if (starts.length >= PER_SECOND && now - starts[0] < 1000) return;
  void play(clip, now);
}

/** Are interface sounds on? (The music player is separate: it has its own keys.) */
export function isSoundOn(): boolean {
  if (on === undefined) {
    try { on = localStorage.getItem(KEY) !== 'off'; } catch { on = true; }
  }
  return on;
}

/** Switch interface sounds on or off, remember it, and tell the page (`rp:sound`, detail true or false). */
export function setSoundOn(value: boolean): void {
  on = !!value;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private mode: it lasts for this page only */ }
  if (!on) hush();
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('rp:sound', { detail: on }));
}
