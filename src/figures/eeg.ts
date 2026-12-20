// Fig. 2, live: a divider that can be dragged across the trace. Every line is already on the page
// (drawn when the site was built); moving the divider only changes one CSS number, --p.
import { range, tween, seen, sayer, clamp } from './live';

export default function eeg(fig: HTMLElement) {
  const body = fig.querySelector<HTMLElement>('.fig-eeg-body')!;
  const plot = fig.querySelector<HTMLElement>('.fig-eeg-plot')!;
  const say = sayer(fig.querySelector('.fig-say')!);
  const secs = Number(body.dataset.seconds);
  const start = Number(body.dataset.cut);
  const at = (p: number) => ((p / 100) * secs).toFixed(2);
  const words = (p: number) =>
    p <= 0 ? 'The whole trace is shown raw.'
    : p >= 100 ? 'The whole trace is separated into its five bands.'
    : `Separated into bands up to ${at(p)}\u00a0s. ${`Raw from there to ${secs} s.`.replace(/ /g, '\u00a0')}`;

  const input = range(plot, { max: 100, value: start, label: 'Divider. Left of it the trace is separated into bands; right of it the trace is raw.' });
  let touched = false;
  const touch = () => { touched = true; input.step = '1'; };
  const set = (p: number, quiet = false) => {
    body.style.setProperty('--p', String(p));
    body.classList.toggle('fig-eeg-lo', p < 16);
    body.classList.toggle('fig-eeg-hi', p > 84);
    input.setAttribute('aria-valuetext', `${at(p)} of ${secs} seconds`);
    if (!quiet) say(words(p));
  };
  input.addEventListener('input', () => { touch(); set(Number(input.value)); });
  input.addEventListener('pointerdown', touch);

  // Dragging anywhere across the trace moves the divider too. A finger that moves up or down is
  // scrolling the page, so for touch the divider waits for a sideways move or a plain tap.
  const follow = (e: PointerEvent) => {
    const r = plot.getBoundingClientRect();
    const p = Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * 100);
    input.value = String(p);
    set(p);
  };
  let down: { x: number; sure: boolean } | null = null;
  plot.addEventListener('pointerdown', (e) => {
    if (e.target === input || e.button) return;
    touch();
    down = { x: e.clientX, sure: e.pointerType !== 'touch' };
    plot.setPointerCapture(e.pointerId);
    if (!down.sure) return;
    follow(e);
    e.preventDefault();
  });
  plot.addEventListener('pointermove', (e) => {
    if (!down || !plot.hasPointerCapture(e.pointerId)) return;
    if (Math.abs(e.clientX - down.x) > 6) down.sure = true;
    if (down.sure) follow(e);
  });
  plot.addEventListener('pointerup', (e) => { if (down && !down.sure) follow(e); down = null; });
  plot.addEventListener('pointercancel', () => { down = null; });

  set(start, true);
  fig.classList.add('fig-live');
  // One hint, once: the divider leans to the right and comes back.
  seen(plot, () => {
    if (touched) return;
    input.step = 'any';
    tween(1700, (k) => { if (touched) return; const p = start + 7 * Math.sin(Math.PI * k); input.value = String(p); set(p, true); },
      () => { if (!touched) { input.step = '1'; input.value = String(start); set(start, true); } });
  });
}
