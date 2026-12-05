// The top bar, balance arc, prompt line, stamina ring and load readout. Stub until U1 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { UiCtx, UiSystem } from './types';

export function createHud(u: UiCtx): UiSystem {
  const el = document.createElement('div');
  el.id = 'hg-hud';
  u.root.append(el);
  return { update() {} };
}
