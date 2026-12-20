// Fig. 3, live: a slider for the amount of lactisole. The receptor drawing and the response
// trace are already on the page; moving the slider redraws the trace and shows or hides molecules.
import { range, tween, seen, sayer } from './live';
import { MAX, START, remains, loose, trace, arrow, words, amountWords } from './model/taste';

export default function taste(fig: HTMLElement) {
  const dose = fig.querySelector<HTMLElement>('.fig-taste-dose')!;
  const now = fig.querySelector<SVGPathElement>('.fig-taste-now')!;
  const shaft = fig.querySelector<SVGLineElement>('.fig-taste-shaft')!;
  const head = fig.querySelector<SVGPathElement>('.fig-taste-head')!;
  const bound = fig.querySelector<SVGGElement>('.fig-taste-bound')!;
  const free = [...fig.querySelectorAll<SVGGElement>('.fig-taste-free')];
  const say = sayer(fig.querySelector('.fig-say')!);
  const y0 = Number(shaft.getAttribute('y1'));
  const show = (el: SVGElement, on: boolean) => el.setAttribute('visibility', on ? 'visible' : 'hidden');

  const input = range(dose.querySelector('.fig-taste-track')!, { max: MAX, value: START, label: 'Amount of lactisole' });
  let touched = false;
  const touch = () => { touched = true; input.step = '1'; };
  const set = (v: number, quiet = false) => {
    const k = remains(v);
    dose.style.setProperty('--v', String(v));
    now.setAttribute('d', trace(k));
    shaft.setAttribute('y2', String(y0 + arrow(k)));
    head.setAttribute('transform', `translate(0 ${arrow(k)})`);
    show(bound, v > 0);
    const n = loose(Math.round(v));
    free.forEach((g, i) => show(g, i < n));
    input.setAttribute('aria-valuetext', `${amountWords(v)}; response ${Math.round(k * 100)}%`);
    if (!quiet) say(words(v));
  };
  input.addEventListener('input', () => { touch(); set(Number(input.value)); });
  input.addEventListener('pointerdown', touch);

  set(START, true);
  fig.classList.add('fig-live');
  // One hint, once: a little more lactisole, then back.
  seen(dose, () => {
    if (touched) return;
    input.step = 'any';
    tween(1800, (k) => { if (touched) return; const v = START + 14 * Math.sin(Math.PI * k); input.value = String(v); set(v, true); },
      () => { if (!touched) { input.step = '1'; input.value = String(START); set(START, true); } });
  });
}
