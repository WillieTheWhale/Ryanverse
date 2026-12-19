// Interface sounds. The sounds themselves are in sounds.ts (loaded when the page is idle); this is the thin
// front the rest of the machine calls, so that a missing or slow sound never holds anything up.
type Sounds = typeof import('./sounds');
let mod: Sounds | null = null, loading: Promise<Sounds | null> | null = null;

function load(): Promise<Sounds | null> {
  loading ??= import('./sounds').then((m) => (mod = m), () => null);
  return loading;
}
/** Fetches the sound code ahead of the first press. Plays nothing. */
export const warmSound = () => { void load(); };
export function sound(name: string) {
  if (mod) mod.sound(name); else void load().then((m) => m?.sound(name));
}
export function isSoundOn(): boolean {
  if (mod) return mod.isSoundOn();
  try { return localStorage.getItem('rp-sound') !== 'off'; } catch { return true; }
}
export function setSoundOn(on: boolean) {
  try { localStorage.setItem('rp-sound', on ? 'on' : 'off'); } catch { /* private mode */ }
  if (mod) mod.setSoundOn(on); else void load().then((m) => m?.setSoundOn(on));
}
