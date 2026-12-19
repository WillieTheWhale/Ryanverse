// Something in the trees that has a line or a photo attached can be opened. The button for it sits on the thing itself,
// so it is found by walking there; from the keyboard, reaching the button walks the page to it.
import { Vector3 } from 'three';
import { shared } from './shared';

export function setupFindNote() {
  const btn = document.getElementById('find') as HTMLButtonElement | null, note = document.getElementById('find-note') as HTMLElement | null;
  if (!btn || !note) return;
  const sheet = document.getElementById('sheet'), root = document.documentElement, top = new Vector3();
  let there = false, box = { x: 0, y: 0, w: 0, h: 0 };
  const isOpen = () => { try { return note.matches(':popover-open'); } catch { return note.classList.contains('open'); } };
  const close = () => { try { (note as any).hidePopover?.(); } catch {} note.classList.remove('open'); };

  // the note opens beside the thing, on the side with more room
  function placeNote() {
    const W = innerWidth, H = innerHeight, nw = Math.min(300, W - 16), gap = 14;
    let left = box.x + box.w + gap;
    if (left + nw > W - 8) left = box.x - gap - nw;
    const beside = left >= 8;
    if (!beside) left = Math.min(Math.max(box.x + box.w / 2 - nw / 2, 8), W - 8 - nw);
    note!.style.left = left.toFixed(0) + 'px';
    const low = box.y + box.h / 2 > H / 2;
    if (beside) { note!.style.top = low ? 'auto' : Math.max(box.y, 8).toFixed(0) + 'px'; note!.style.bottom = low ? Math.max(H - box.y - box.h, 8).toFixed(0) + 'px' : 'auto'; }
    else { note!.style.top = low ? 'auto' : Math.min(box.y + box.h + 34, H - 60).toFixed(0) + 'px'; note!.style.bottom = low ? Math.max(H - box.y + gap, 8).toFixed(0) + 'px' : 'auto'; }
  }
  function follow() {
    const f = shared.forest, at = shared.finds?.at;
    let ok = false;
    if (f && at) {
      const fd = shared.finds!, s = f.project(at), d = f.camera.position.distanceTo(at);
      const h = Math.abs(f.project(top.copy(at).setY(at.y + fd.size / 2)).y - s.y) * 2, w = h * fd.wide / fd.size;
      const r = sheet && !root.classList.contains('bare') ? sheet.getBoundingClientRect() : null;
      const under = !!r && s.x > r.left - 12 && s.x < r.right + 12 && s.y > r.top - 12 && s.y < r.bottom + 12;
      ok = !s.behind && d < fd.reach && s.x > 30 && s.x < innerWidth - 30 && s.y > 30 && s.y < innerHeight - 30 && !under;
      if (ok) {
        const bw = Math.max(w, 44), bh = Math.max(h, 44);
        box = { x: s.x - bw / 2, y: s.y - bh / 2, w: bw, h: bh };
        btn!.style.transform = `translate(${box.x.toFixed(1)}px,${box.y.toFixed(1)}px)`;
        btn!.style.width = bw.toFixed(1) + 'px'; btn!.style.height = bh.toFixed(1) + 'px';
      }
    }
    if (ok !== there) { there = ok; btn!.classList.toggle('there', ok); if (!ok) { btn!.style.transform = btn!.style.width = btn!.style.height = ''; if (isOpen()) close(); } }
    if (there && isOpen()) placeNote();
  }
  note.addEventListener('beforetoggle', (e: any) => { if (e.newState !== 'open') return; note.classList.toggle('mid', !there); if (there) placeNote(); });
  note.addEventListener('toggle', (e: any) => btn.classList.toggle('open', e.newState === 'open'));
  // from the keyboard: going to the button walks to the end of the page, where the thing is
  btn.addEventListener('focus', () => { if (!there && btn.matches(':focus-visible')) scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }); });
  btn.hidden = false;
  shared.afterFrame.push(follow);
  follow();
}
