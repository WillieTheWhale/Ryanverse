// Fig. 1, live. The six stops are radio buttons and already work without this file (the stylesheet
// follows whichever is checked). This adds three things: the ring glides along the route instead of
// jumping, it can be dragged along the route, and a line of text says where it has arrived.
import { tween, seen, still, clamp } from './live';

export default function gutBrain(fig: HTMLElement) {
  const plate = fig.querySelector<HTMLElement>('.fig-gb-plate')!;
  const svg = plate.querySelector('svg')!;
  const route = fig.querySelector<SVGPathElement>('.fig-gb-route')!;
  const ring = fig.querySelector<SVGGElement>('.fig-gb-ring')!;
  const radios = [...fig.querySelectorAll<HTMLInputElement>('.fig-gb-r')];
  const notes = [...fig.querySelectorAll<HTMLElement>('.fig-gb-t')];
  const live = fig.querySelector<HTMLElement>('.fig-say')!;
  const current = () => Math.max(0, radios.findIndex((r) => r.checked));

  // Sample the route once, and find how far along it each stop lies.
  const total = route.getTotalLength();
  const N = 160;
  const pts = Array.from({ length: N + 1 }, (_, i) => route.getPointAtLength((i / N) * total));
  /** The place on the route nearest to a point, as a length along the route. */
  const nearest = (x: number, y: number) => {
    let best = 0, d = Infinity;
    for (let i = 0; i <= N; i++) { const q = (pts[i].x - x) ** 2 + (pts[i].y - y) ** 2; if (q < d) { d = q; best = i; } }
    let pos = best;
    for (const j of [best - 1, best]) {               // then between that sample and its neighbours
      if (j < 0 || j >= N) continue;
      const a = pts[j], vx = pts[j + 1].x - a.x, vy = pts[j + 1].y - a.y;
      const t = clamp(((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
      const q = (a.x + t * vx - x) ** 2 + (a.y + t * vy - y) ** 2;
      if (q <= d) { d = q; pos = j + t; }
    }
    return (pos / N) * total;
  };
  const stops = (JSON.parse(svg.dataset.stops!) as [number, number][]).map(([x, y]) => nearest(x, y));

  let at = stops[current()];        // where the ring is, as a length along the route
  let stop = () => {};              // stops the glide in progress
  let touched = false;
  let dragging = false;
  const place = (len: number) => { at = len; const p = route.getPointAtLength(len); ring.style.transform = `translate(${p.x}px,${p.y}px)`; };
  const go = (i: number) => {
    stop();
    const from = at, to = stops[i];
    stop = tween(still() ? 0 : clamp(Math.abs(to - from) * 5, 260, 1100), (k) => place(from + (to - from) * k));
  };
  radios.forEach((r, i) => r.addEventListener('change', () => {
    if (!r.checked) return;
    touched = true;
    if (!dragging) go(i);
    live.textContent = `Stop ${i + 1} of ${radios.length}. ${notes[i].textContent}`;
  }));

  // Dragging the ring: it keeps to the route, and the nearest stop becomes the current one.
  const follow = (e: PointerEvent) => {
    const box = svg.getBoundingClientRect(), view = svg.viewBox.baseVal;
    const len = nearest(((e.clientX - box.left) / box.width) * view.width, ((e.clientY - box.top) / box.height) * view.height);
    place(len);
    let i = 0;
    stops.forEach((s, j) => { if (Math.abs(s - len) < Math.abs(stops[i] - len)) i = j; });
    if (!radios[i].checked) { radios[i].checked = true; radios[i].dispatchEvent(new Event('change', { bubbles: true })); }
  };
  const drop = () => { if (!dragging) return; dragging = false; ring.classList.remove('fig-gb-held'); go(current()); };
  ring.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    stop(); touched = true; dragging = true;
    ring.setPointerCapture(e.pointerId);
    ring.classList.add('fig-gb-held');
    e.preventDefault();
  });
  ring.addEventListener('pointermove', (e) => { if (dragging) follow(e); });
  ring.addEventListener('pointerup', drop);
  ring.addEventListener('pointercancel', drop);
  ring.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });   // a finger on the ring drags it, not the page

  // WebKit stops matching :focus-visible once the arrow keys move between radio buttons, so the
  // stylesheet is also told when the keyboard is in use (see .fig-gb-keys in Figure.astro).
  const body = fig.querySelector<HTMLElement>('.fig-gb-body')!;
  radios.forEach((r) => r.addEventListener('keydown', () => body.classList.add('fig-gb-keys')));
  body.addEventListener('pointerdown', () => body.classList.remove('fig-gb-keys'));

  place(at);
  fig.classList.add('fig-live');
  // One hint, once: the ring sets off along the route and comes back.
  seen(plate, () => {
    if (touched || !radios[0].checked) return;
    const from = at;
    stop = tween(1500, (k) => place(from + 16 * Math.sin(Math.PI * k)));
  });
}
