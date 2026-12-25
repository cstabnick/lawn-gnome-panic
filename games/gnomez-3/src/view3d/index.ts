// Entry point for the 3D view: a 44 px "3D" button in #ui and the key "V" toggle one shared View3D.
import type { KernelViews } from '../sim/kernelStream';
import { View3D, type View3dBase } from './view3d';

export { View3D, type View3dBase } from './view3d';
export { buildHeightfield, baseBoxes, terrainStats, claimRgb, TILE_RGB } from './terrain3d';

/** What the toggle needs for the window on screen. `null` means nothing to show yet. */
export interface View3dSnapshot {
  views: KernelViews;
  gridW: number;
  gridH: number;
  bases?: View3dBase[];
}

const BUTTON_CSS = [
  'position: fixed',
  'top: calc(12px + env(safe-area-inset-top, 0px))',
  'right: calc(12px + env(safe-area-inset-right, 0px))',
  'z-index: 6',
  'min-width: 44px',
  'min-height: 44px',
  'padding: 0 12px',
  'font: 600 14px ui-sans-serif, system-ui, sans-serif',
  'color: #d6e2f0',
  'background: rgba(12, 16, 23, 0.82)',
  'border: 1px solid rgba(88, 166, 255, 0.35)',
  'border-radius: 8px',
  'cursor: pointer',
  'touch-action: manipulation',
].join(';');

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement || target.isContentEditable;
}

/**
 * Mounts the 3D toggle. `getViews` is read each time the view opens. Returns a dispose function
 * that removes the button and the key listener and disposes the renderer.
 */
export function mountView3dToggle(ui: HTMLElement, getViews: () => View3dSnapshot | null): () => void {
  const view = new View3D(ui);

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'dg-view3d-toggle';
  btn.textContent = '3D';
  btn.title = 'Toggle 3D view (key V)';
  btn.setAttribute('aria-pressed', 'false');
  btn.style.cssText = BUTTON_CSS;
  ui.appendChild(btn);

  const toggle = (): void => {
    if (view.isShown) {
      view.hide();
    } else {
      const snap = getViews();
      if (!snap) return;
      view.show(snap.views, snap.gridW, snap.gridH, snap.bases ?? []);
    }
    btn.setAttribute('aria-pressed', String(view.isShown));
  };

  btn.addEventListener('click', toggle);

  const onKey = (e: KeyboardEvent): void => {
    if (e.code !== 'KeyV') return; // "3" is the 15x speed key
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isTypingTarget(e.target)) return;
    toggle();
  };
  window.addEventListener('keydown', onKey);

  return () => {
    window.removeEventListener('keydown', onKey);
    btn.removeEventListener('click', toggle);
    btn.remove();
    view.dispose();
  };
}
