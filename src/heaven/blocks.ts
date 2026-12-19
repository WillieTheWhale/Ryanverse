// Brings the loud blocks inside the screen to life. Runs once for every page shown.
import { openWindow, wireDialog, type Look } from './windows';

export function initBlocks(root: HTMLElement) {
  // pop-up windows: without scripting the block is a <details> that opens in place; here it opens a window instead
  for (const d of root.querySelectorAll<HTMLDetailsElement>('details.popup')) {
    const summary = d.querySelector('summary');
    if (!summary || d.dataset.wired) continue;
    d.dataset.wired = '1';
    summary.addEventListener('click', (e) => {
      e.preventDefault();
      const img = d.querySelector<HTMLImageElement>('.fallback img');
      openWindow({
        id: 'popup-' + (d.id || summary.textContent),
        title: d.dataset.title || 'Untitled',
        look: (d.dataset.look as Look) || 'xp',
        text: d.dataset.text || '',
        image: img ? { src: img.getAttribute('src')!, alt: img.alt } : null,
        icon: '/heaven/ui/icons/notepad-16.png',
        opener: summary,
      });
    });
  }
  for (const dlg of root.querySelectorAll<HTMLElement>('.dlg[data-dialog]')) wireDialog(dlg);
}
