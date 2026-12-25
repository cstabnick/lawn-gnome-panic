// The dialogue box for gnome lines: one line at a time, from `say` events (docs/roadmaps/homeward-gnome/E1-areas.md, U8).
import { firstPad } from '@lawn/gamepad';
import { lineFor } from '../data/lines';
import { GNOME_NAMES } from '../world/locations';
import type { GnomeId } from '../types';
import type { UiCtx, UiSystem } from './types';

interface Line { who: GnomeId; text: string }

const STYLE = `
#hg-dialog { position: fixed; left: 50%; transform: translateX(-50%);
  bottom: calc(env(safe-area-inset-bottom, 0px) + 8px); width: calc(100% - 16px); max-width: 560px;
  max-height: 34%; box-sizing: border-box; padding: 12px 16px; border-radius: 12px; background: rgba(24, 34, 22, 0.92);
  color: #f4f1e6; font: 16px/1.4 system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
  pointer-events: auto; cursor: pointer; touch-action: manipulation; min-height: 44px; display: none; }
#hg-dialog.on { display: block; }
#hg-dialog .hg-dl-name { font-weight: 700; color: #e8c872; margin-bottom: 4px; }
#hg-dialog .hg-dl-text { margin: 0; }
#hg-dialog .hg-dl-hint { margin-top: 6px; font-size: 12px; opacity: 0.7; text-align: right; }
`;

export function createDialog(u: UiCtx): UiSystem {
  // Calls per key: lineFor(key, n) picks the n-th line of that key.
  const counts: Record<string, number> = {};
  const queue: Line[] = [];
  let showing: Line | null = null;
  let prevA = false;

  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.appendChild(style);

  const box = document.createElement('div');
  box.id = 'hg-dialog';
  box.setAttribute('role', 'dialog');
  box.innerHTML = '<div class="hg-dl-name"></div><p class="hg-dl-text"></p>'
    + `<div class="hg-dl-hint">${u.isTouch ? 'Tap to continue' : 'Click, Space, Enter, F or A to continue'}</div>`;
  u.root.appendChild(box);
  const nameEl = box.querySelector('.hg-dl-name') as HTMLElement;
  const textEl = box.querySelector('.hg-dl-text') as HTMLElement;

  const render = (): void => {
    const visible = showing !== null && u.panels.current() === 'dialog';
    box.classList.toggle('on', visible);
    if (!showing) return;
    nameEl.textContent = GNOME_NAMES[showing.who];
    textEl.textContent = showing.text;
  };

  // Next line, or close the panel when none is left.
  const advance = (): void => {
    const next = queue.shift();
    if (next) {
      showing = next;
      render();
    } else {
      showing = null;
      render();
      u.panels.close();
    }
  };

  u.bus.on('say', (p) => {
    const n = counts[p.key] ?? 0;
    counts[p.key] = n + 1;
    const line = lineFor(p.key, n);
    if (line) queue.push({ who: line.who, text: line.text });
  });

  box.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (showing && u.panels.current() === 'dialog') advance();
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || !showing || u.panels.current() !== 'dialog') return;
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') {
      e.preventDefault();
      advance();
    }
  });

  return {
    update() {
      const cur = u.panels.current();
      if (showing && cur !== 'dialog') {
        // Closed by someone else (dropped), or covered by another panel (kept for later).
        if (cur !== null) queue.unshift(showing);
        showing = null;
      }
      if (!showing && cur === null && queue.length > 0) {
        showing = queue.shift()!;
        u.panels.open('dialog', showing);
      }
      // Pad A: the rising edge only, tracked every frame so a press held from before does not skip a line.
      const pad = firstPad();
      const a = !!pad?.buttons[0]?.pressed;
      if (a && !prevA && showing && u.panels.current() === 'dialog') advance();
      prevA = a;
      render();
    },
  };
}
