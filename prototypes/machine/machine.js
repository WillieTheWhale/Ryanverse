/* machine.js: fits the frame to the window and runs the small live parts. No dependencies.
   Query flags for screenshots:  ?lr  low road on,  ?win  sample window open,  ?menu  handheld menu open. */
(() => {
  'use strict';
  const root = document.documentElement;
  const M = document.getElementById('machine');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = new URLSearchParams(location.search);

  /* ---------------------------------------------------------------- fit
     The frame is designed in layout px (the master render is 1312 x 788). It is never drawn smaller than
     REF (so the screen always has room for a 60 to 75 character column) and never larger than MAX
     (beyond that it floats on the grid). Between the two the stretch zones absorb the difference.
     The zoom s scales the whole thing: the smallest window that fits REF at s = S_MIN is 850 x 504. */
  const REF = { w: 1180, h: 700 }, MAX = { w: 1380, h: 960 }, S_MIN = 0.72, S_MAX = 1.5;
  const PHONE = 860;            // below this width the page is the handheld (see handheld.css)
  const HH = { w: 390 };        // the handheld is designed 390 layout px wide
  let S = 1;
  function fit() {
    const vw = root.clientWidth, vh = innerHeight;
    if (root.classList.contains('low-road')) { S = 1; M.style.cssText = ''; return; }
    if (vw < PHONE) {
      S = Math.min(vw / HH.w, 1.3);
      M.style.setProperty('--s', S.toFixed(4));
      M.style.setProperty('--m-w', HH.w + 'px');
      M.style.setProperty('--m-h', Math.floor(vh / S) + 'px');
      return;
    }
    const m = (vw >= 1280 && vh >= 760) ? Math.round(Math.min(vw, vh) * 0.012) : 0;      // air around the frame
    S = Math.max(S_MIN, Math.min((vw - 2 * m) / REF.w, (vh - 2 * m) / REF.h, S_MAX));
    const even = v => 2 * Math.floor(v / 2);
    M.style.setProperty('--s', S.toFixed(4));
    M.style.setProperty('--m-w', even(Math.min((vw - 2 * m) / S, MAX.w)) + 'px');
    M.style.setProperty('--m-h', even(Math.min((vh - 2 * m) / S, MAX.h)) + 'px');
  }

  /* ---------------------------------------------------------------- background grid
     Black with a green wireframe grid that bends toward the pointer. It is redrawn only when the pointer
     moves or the window changes size: there is no animation loop. */
  const cv = $('#grid'), g = cv.getContext('2d');
  let px = -1e4, py = -1e4, queued = false;
  function drawGrid() {
    queued = false;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const cell = Math.max(26, Math.round(Math.min(w, h) / 24));
    const R = Math.max(180, Math.min(w, h) * 0.3), K = 0.42, step = 12;
    const warp = (x, y) => {
      const dx = px - x, dy = py - y, f = K * Math.exp(-(dx * dx + dy * dy) / (2 * R * R));
      return [x + dx * f, y + dy * f];
    };
    const ox = (w / 2) % cell, oy = (h / 2) % cell;
    g.lineWidth = 1;
    g.strokeStyle = 'rgba(96,232,24,.42)';
    g.beginPath();
    for (let x = ox - cell; x <= w + cell; x += cell) {
      for (let y = -step; y <= h + step; y += step) { const p = warp(x, y); y < 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); }
    }
    for (let y = oy - cell; y <= h + cell; y += cell) {
      for (let x = -step; x <= w + step; x += step) { const p = warp(x, y); x < 0 ? g.moveTo(p[0], p[1]) : g.lineTo(p[0], p[1]); }
    }
    g.stroke();
    g.fillStyle = 'rgba(216,248,72,.8)';                      // bright nodes where the lines cross
    for (let x = ox - cell; x <= w + cell; x += cell) {
      for (let y = oy - cell; y <= h + cell; y += cell) { const p = warp(x, y); g.fillRect(p[0] - 1, p[1] - 1, 2, 2); }
    }
  }
  const queueGrid = () => { if (!queued) { queued = true; requestAnimationFrame(drawGrid); } };
  addEventListener('pointermove', e => { px = e.clientX; py = e.clientY; queueGrid(); }, { passive: true });
  addEventListener('resize', () => { fit(); queueGrid(); });
  if (q.has('px')) { px = +q.get('px'); py = +q.get('py'); }      // fixed pointer for screenshots

  /* ---------------------------------------------------------------- status line: typed, with a prompt */
  const say = $('#say'), IDLE = 'ready. demo post loaded.';
  let typing = 0, back = 0;
  function type(text) {
    clearInterval(typing); clearTimeout(back);
    if (!say) return;
    if (reduced) { say.textContent = text; return; }
    let i = 0;
    say.textContent = '';
    typing = setInterval(() => { say.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typing); }, 18);
  }
  for (const el of $$('[data-say]')) {
    const on = () => type(el.dataset.say), off = () => { clearTimeout(back); back = setTimeout(() => type(IDLE), 900); };
    el.addEventListener('pointerenter', on); el.addEventListener('focus', on);
    el.addEventListener('pointerleave', off); el.addEventListener('blur', off);
  }

  /* ---------------------------------------------------------------- section keys: the lamp follows the section */
  const screen = $('#screen');
  const keys = $$('.key'), pads = $$('.hh-pad a');
  function mark(hash) {
    for (const k of [...keys, ...pads]) {
      if (k.getAttribute('href') === hash) k.setAttribute('aria-current', 'page'); else k.removeAttribute('aria-current');
    }
  }
  addEventListener('hashchange', () => { if ($$('.key').some(k => k.getAttribute('href') === location.hash)) mark(location.hash); });
  if (location.hash && keys.some(k => k.getAttribute('href') === location.hash)) mark(location.hash);

  /* ENTER: put the keyboard in the screen and turn the page */
  $('.enter')?.addEventListener('click', () => {
    screen.focus({ preventScroll: true });
    screen.scrollBy({ top: screen.clientHeight * 0.85, behavior: reduced ? 'auto' : 'smooth' });
    type('enter: next page of the demo post');
  });

  /* LR: the low road */
  const lrBtn = $('.lr');
  function lowRoad(on) {
    root.classList.toggle('low-road', on);
    lrBtn?.setAttribute('aria-pressed', String(on));
    fit(); queueGrid();
    if (on) scrollTo(0, 0);
  }
  lrBtn?.addEventListener('click', () => lowRoad(!root.classList.contains('low-road')));
  $('.lr2')?.addEventListener('click', () => { menu(false); lowRoad(true); });

  /* ---------------------------------------------------------------- visitor counter (fake) and connection trace */
  const digits = $$('.counter span');
  let visitors = 4096;
  const showCount = () => { String(visitors).padStart(6, '0').split('').forEach((d, i) => { if (digits[i]) digits[i].textContent = d; }); };
  setTimeout(() => { visitors += 1; showCount(); $('.counter')?.setAttribute('aria-label', 'Visitor counter: ' + String(visitors).padStart(6, '0') + ' (demo)'); }, 2600);

  const conn = $('#conn');
  if (conn) {
    const c = conn.getContext('2d'), w = conn.width, h = conn.height;
    let t = 0;
    const trace = () => {
      c.clearRect(0, 0, w, h);
      c.strokeStyle = 'rgba(166,242,85,.22)'; c.lineWidth = 1;
      c.beginPath(); for (let x = 20.5; x < w; x += 20) { c.moveTo(x, 6); c.lineTo(x, h - 6); } c.moveTo(6, h / 2 + .5); c.lineTo(w - 6, h / 2 + .5); c.stroke();
      c.strokeStyle = '#D8F848'; c.lineWidth = 2; c.shadowColor = 'rgba(200,255,60,.8)'; c.shadowBlur = 6;
      c.beginPath();
      for (let x = 6; x <= w - 6; x += 2) {
        const u = x / w * 9 + t;
        const y = h / 2 + Math.sin(u * 2.1) * 9 * Math.sin(u * 0.37 + 1) + Math.sin(u * 7.3 + t) * 3;
        x === 6 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke(); c.shadowBlur = 0;
    };
    trace();
    if (!reduced) setInterval(() => { if (!document.hidden && !root.classList.contains('low-road')) { t += 0.35; trace(); } }, 110);
  }

  /* ---------------------------------------------------------------- the sample window: drag by the title bar, close it */
  const win = $('#win'), bar = $('#win-bar');
  let wx = 0, wy = 0, opener = null;
  const place = () => { win.style.setProperty('--wx', Math.round(wx) + 'px'); win.style.setProperty('--wy', Math.round(wy) + 'px'); };
  function openWin(from) {
    opener = from || document.activeElement;
    const handheld = root.clientWidth < PHONE, lr = root.classList.contains('low-road');
    win.hidden = false;
    const mw = M.offsetWidth, mh = M.offsetHeight;
    wx = lr ? 0 : handheld ? (HH.w - 300) / 2 : Math.max(210, (mw - 300) / 2 - 20);
    wy = lr ? 0 : handheld ? 210 : Math.max(120, mh * 0.26);
    place();
    $('.win-ok').focus({ preventScroll: true });
    type('urgent: demo window opened');
  }
  function closeWin() { if (win.hidden) return; win.hidden = true; opener?.focus?.({ preventScroll: true }); }
  $('.urgent')?.addEventListener('click', e => openWin(e.currentTarget));
  for (const b of $$('.openwin')) b.addEventListener('click', e => { menu(false); openWin(e.currentTarget); });
  for (const b of $$('.win-x,.win-ok,.win-cancel')) b.addEventListener('click', closeWin);
  bar.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const x0 = e.clientX, y0 = e.clientY, sx = wx, sy = wy;
    bar.setPointerCapture(e.pointerId);
    const move = ev => { wx = sx + (ev.clientX - x0) / S; wy = sy + (ev.clientY - y0) / S; place(); };
    const up = () => { bar.removeEventListener('pointermove', move); bar.removeEventListener('pointerup', up); bar.removeEventListener('pointercancel', up); };
    bar.addEventListener('pointermove', move); bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
  });

  /* ---------------------------------------------------------------- handheld: MENU key */
  const menuBtn = $('.hk-menu'), menuEl = $('#hh-menu');
  function menu(on) {
    if (!menuEl) return;
    menuEl.hidden = !on;
    menuBtn?.setAttribute('aria-expanded', String(on));
  }
  menuBtn?.addEventListener('click', () => menu(menuEl.hidden));
  menuEl?.addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') { closeWin(); menu(false); } });

  /* ---------------------------------------------------------------- go */
  if (q.has('lr')) lowRoad(true); else fit();
  drawGrid();
  showCount();
  if (q.has('win')) openWin(null);
  if (q.has('menu')) menu(true);
  if (!reduced) setTimeout(() => type(IDLE), 300);
})();
