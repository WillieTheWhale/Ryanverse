// Small helpers shared by the three figures once they are live. Loaded only with a figure.

/** True when the visitor has asked for reduced motion: then nothing animates. */
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A real range input (keyboard, touch and screen readers come with it). Styled by .fig-range. */
export function range(host: Element, o: { max: number; value: number; label: string }) {
  const el = document.createElement('input');
  el.type = 'range';
  el.className = 'fig-range';
  el.min = '0';
  el.max = String(o.max);
  el.step = '1';
  el.value = String(o.value);
  el.setAttribute('aria-label', o.label);
  host.append(el);
  return el;
}

/** Calls step(0…1) over `ms` with a soft start and stop. Returns a function that stops it. */
export function tween(ms: number, step: (k: number) => void, done?: () => void) {
  if (still() || ms <= 0) { step(1); done?.(); return () => {}; }
  let id = 0;
  const t0 = performance.now();
  const tick = (now: number) => {
    const x = Math.min(1, Math.max(0, (now - t0) / ms));
    step(x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
    if (x < 1) id = requestAnimationFrame(tick); else done?.();
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}

/** Calls fn once, the first time `el` is mostly on screen. Used for the one hint that a handle moves. */
export function seen(el: Element, fn: () => void) {
  if (still() || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); window.setTimeout(fn, 500); } }, { threshold: 0.75 });
  io.observe(el);
}

/** Writes the state line at most a few times a second, so a screen reader is not flooded while dragging. */
export function sayer(el: Element) {
  let timer = 0;
  let next = '';
  return (text: string) => {
    next = text;
    if (!timer) timer = window.setTimeout(() => { timer = 0; if (el.textContent !== next) el.textContent = next; }, 200);
  };
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
