// The build sheet: piece picker, waypost message, ghost reason, progress and Rotate / Confirm / Cancel.
// Touch aiming: a drag on the canvas moves the ghost (buildUi.aim); a second pointer sets the far end (buildUi.aimB).
import { ITEMS, PIECES, WAYPOST_MSGS } from '../config';
import type { ItemKind, PieceKind } from '../types';
import { PIECE_KINDS } from '../types';
import { costOf, missingFor } from '../rules/build';
import { pickGround } from '../view/pick';
import { prefabIconElement } from '@lawn/prefabs';
import type { UiCtx, UiSystem } from './types';

// Local: prefab icon id and emoji fallback per piece.
const PIECE_ICON: Record<PieceKind, [string, string]> = {
  waypost: ['waypost', '🚩'],
  plank: ['walk-plank', '🪵'],
  plankBridge: ['marsh-boardwalk-deck', '🌉'],
  stones: ['stepping-stone', '🪨'],
  rope: ['rope-anchor-stake', '🪢'],
  ladder: ['ladder', '🪜'],
  ropeBridge: ['rope-bridge-slat', '🌉'],
  path: ['flagstone-path', '🧱'],
  shelter: ['carrier-shelter', '⛺'],
  zip: ['zip-anchor-post', '🎢'],
};

// Local: the sheet's style tag id (one tag per module, selectors all under #hg-build).
const STYLE_ID = 'hg-build-style';
const CSS = `
#hg-build { position: fixed; z-index: 20; display: flex; flex-direction: column; gap: 8px; box-sizing: border-box;
  padding: 10px; border-radius: 14px; background: rgba(26, 34, 22, 0.94); color: #f3efe2;
  font: 13px/1.25 system-ui, sans-serif; max-height: 42vh; pointer-events: auto;
  left: calc(env(safe-area-inset-left, 0px) + 8px); right: calc(env(safe-area-inset-right, 0px) + 96px);
  bottom: calc(env(safe-area-inset-bottom, 0px) + 8px); }
#hg-build[hidden] { display: none !important; }
#hg-build.hg-desk { left: 50%; right: auto; bottom: 16px; width: min(620px, calc(100vw - 32px));
  transform: translateX(-50%); }
#hg-build #hg-build-pieces { display: flex; gap: 6px; overflow-x: auto; flex: 0 0 auto; }
#hg-build .hg-tile { flex: 0 0 84px; display: flex; flex-direction: column; align-items: center; gap: 2px;
  background: none; border: 0; padding: 2px; color: inherit; font: inherit; cursor: pointer; }
#hg-build .hg-tile-btn { width: 64px; height: 64px; border-radius: 12px; border: 2px solid transparent;
  background: rgba(255, 255, 255, 0.08); display: flex; align-items: center; justify-content: center; }
#hg-build .hg-tile-btn img, #hg-build .hg-tile-btn .prefab-icon { width: 40px; height: 40px; font-size: 32px; }
#hg-build .hg-tile.on .hg-tile-btn { border-color: #e8c15a; background: rgba(232, 193, 90, 0.2); }
#hg-build .hg-tile.dim { opacity: 0.45; }
#hg-build .hg-tile-name { font-size: 11px; font-weight: 600; text-align: center; line-height: 1.1; }
#hg-build .hg-tile-cost { font-size: 10px; opacity: 0.8; text-align: center; line-height: 1.1; }
#hg-build #hg-build-msgs { display: flex; gap: 6px; overflow-x: auto; flex: 0 0 auto; }
#hg-build #hg-build-msgs[hidden] { display: none !important; }
#hg-build .hg-msg { flex: 0 0 auto; min-height: 44px; padding: 0 10px; border-radius: 10px; border: 2px solid transparent;
  background: rgba(255, 255, 255, 0.1); color: inherit; font: inherit; }
#hg-build .hg-msg.on { border-color: #e8c15a; background: rgba(232, 193, 90, 0.2); }
#hg-build #hg-build-status { min-height: 20px; font-weight: 600; flex: 0 0 auto; }
#hg-build #hg-build-status.hg-bad { color: #ff9a8a; }
#hg-build #hg-build-status.hg-good { color: #8ee08a; }
#hg-build #hg-build-progress { height: 8px; border-radius: 4px; background: rgba(255, 255, 255, 0.15);
  overflow: hidden; flex: 0 0 auto; }
#hg-build #hg-build-progress[hidden] { display: none !important; }
#hg-build #hg-build-fill { height: 100%; width: 0; background: #8ee08a; }
#hg-build #hg-build-actions { display: flex; gap: 8px; flex: 0 0 auto; }
#hg-build .hg-act { flex: 1 1 0; min-height: 56px; border-radius: 12px; border: 0; background: #d9d4c4; color: #1b2216;
  font: 700 15px system-ui, sans-serif; touch-action: manipulation; }
#hg-build .hg-act.hg-confirm { background: #7fd16b; }
#hg-build .hg-act.hg-cancel { background: #e3a08a; }
#hg-build .hg-act:disabled { background: #55604c; color: #9aa38f; }
#hg-build.hg-touch { touch-action: manipulation; }
@media (orientation: landscape) {
  #hg-build.hg-touch { left: calc(env(safe-area-inset-left, 0px) + 8px); right: auto; width: 34vw; max-height: none;
    top: calc(env(safe-area-inset-top, 0px) + 60px); bottom: calc(env(safe-area-inset-bottom, 0px) + 8px); }
  #hg-build.hg-touch #hg-build-pieces { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px;
    overflow-y: auto; overflow-x: hidden; flex: 1 1 auto; min-height: 0; }
  #hg-build.hg-touch #hg-build-msgs { flex-wrap: wrap; overflow: hidden; }
  #hg-build.hg-touch .hg-tile { flex: none; width: 100%; }
}
`;

function setText(el: HTMLElement, s: string): void {
  if (el.textContent !== s) el.textContent = s;
}

function costLabel(cost: Partial<Record<ItemKind, number>>): string {
  return (Object.keys(cost) as ItemKind[]).map((k) => `${cost[k]} ${ITEMS[k].label.toLowerCase()}`).join(', ');
}

export function createBuildSheet(u: UiCtx): UiSystem {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.append(style);
  }

  const el = document.createElement('div');
  el.id = 'hg-build';
  el.hidden = true;
  u.root.append(el);

  const pieces = document.createElement('div');
  pieces.id = 'hg-build-pieces';
  const tiles = PIECE_KINDS.map((kind) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hg-tile';
    const box = document.createElement('span');
    box.className = 'hg-tile-btn';
    const [icon, emoji] = PIECE_ICON[kind];
    box.append(prefabIconElement(icon, emoji, 40));
    const name = document.createElement('span');
    name.className = 'hg-tile-name';
    name.textContent = PIECES[kind].label;
    const cost = document.createElement('span');
    cost.className = 'hg-tile-cost';
    b.append(box, name, cost);
    b.addEventListener('click', () => { u.buildUi.kind = kind; });
    pieces.append(b);
    return { kind, el: b, cost };
  });
  el.append(pieces);

  const msgs = document.createElement('div');
  msgs.id = 'hg-build-msgs';
  msgs.hidden = true;
  const msgBtns = WAYPOST_MSGS.map((text, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'hg-msg';
    b.textContent = text;
    b.addEventListener('click', () => { u.buildUi.msg = i; });
    msgs.append(b);
    return b;
  });
  el.append(msgs);

  const status = document.createElement('div');
  status.id = 'hg-build-status';
  el.append(status);

  const progress = document.createElement('div');
  progress.id = 'hg-build-progress';
  progress.hidden = true;
  const fill = document.createElement('div');
  fill.id = 'hg-build-fill';
  progress.append(fill);
  el.append(progress);

  const actions = document.createElement('div');
  actions.id = 'hg-build-actions';
  const mk = (cls: string, text: string, on: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `hg-act ${cls}`;
    b.textContent = text;
    b.addEventListener('click', on);
    return b;
  };
  const rotate = mk('hg-rotate', 'Rotate', () => { u.buildUi.rotate += 1; });
  const confirm = mk('hg-confirm', 'Confirm', () => { u.buildUi.confirm += 1; });
  const cancel = mk('hg-cancel', 'Cancel', () => { u.buildUi.cancel += 1; });
  actions.append(rotate, confirm, cancel);
  el.append(actions);

  // Touch aiming on the canvas (the sheet and the other UI sit above it, so their pointers never reach it).
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  const ptrs: number[] = [];
  const aimAt = (e: PointerEvent, i: number): void => {
    const r = canvas!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    const p = pickGround(u.camera, u.terrain, x, y);
    if (!p) return;
    if (i === 0) u.buildUi.aim = p; else u.buildUi.aimB = p;
  };
  const touchy = (): boolean => u.isTouch || u.touch.active;
  if (canvas) {
    canvas.addEventListener('pointerdown', (e) => {
      if (!u.sim.build.open || !touchy() || ptrs.length >= 2) return;
      ptrs.push(e.pointerId);
      aimAt(e, ptrs.length - 1);
    });
    canvas.addEventListener('pointermove', (e) => {
      const i = ptrs.indexOf(e.pointerId);
      if (i >= 0) aimAt(e, i);
    });
    const up = (e: PointerEvent): void => {
      const i = ptrs.indexOf(e.pointerId);
      if (i < 0) return;
      ptrs.splice(i, 1);
      if (ptrs.length < 2) u.buildUi.aimB = null;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
  }

  return {
    update() {
      const b = u.sim.build;
      const hod = u.sim.carrier.hod;
      const touch = touchy();
      el.classList.toggle('hg-touch', touch);
      el.classList.toggle('hg-desk', !touch);
      el.hidden = !b.open;
      if (!b.open) {
        if (ptrs.length === 0 && (u.buildUi.aim || u.buildUi.aimB)) {
          u.buildUi.aim = null;
          u.buildUi.aimB = null;
        }
        return;
      }

      const sel = u.buildUi.kind ?? b.kind;
      for (const t of tiles) {
        t.el.classList.toggle('on', t.kind === sel);
        t.el.classList.toggle('dim', missingFor(t.kind, hod) !== null);
        setText(t.cost, costLabel(costOf(t.kind, hod)));
      }

      msgs.hidden = sel !== 'waypost';
      msgBtns.forEach((m, i) => m.classList.toggle('on', i === u.buildUi.msg));

      const ghost = b.ghost && b.ghost.kind === sel ? b.ghost : null;
      const missing = sel ? missingFor(sel, hod) : null;
      const ok = !!ghost && ghost.ok;
      let text: string;
      if (ok) text = 'Ready';
      else if (ghost) text = ghost.reason;
      else if (missing) text = missing;
      else text = sel ? 'Aim the ghost on the ground' : 'Pick a piece';
      setText(status, text);
      status.classList.toggle('hg-good', ok);
      status.classList.toggle('hg-bad', !ok);

      const pk = b.kind ?? sel;
      if (b.progress >= 0 && pk) {
        progress.hidden = false;
        fill.style.width = `${Math.min(1, b.progress / PIECES[pk].buildT) * 100}%`;
      } else {
        progress.hidden = true;
      }
      confirm.disabled = !ok;
    },
  };
}
