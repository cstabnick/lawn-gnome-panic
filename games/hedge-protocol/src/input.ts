// Keyboard, gamepad and on-screen touch input, merged into one InputState per read().
// The key state (createKeyState) is pure so it can be tested in node; createInput wires it to the DOM.
import type { ActContext, InputState } from './types';

export type InputMode = 'play' | 'scene' | 'menu';

export interface Input {
  /** Current state; edge flags (…Pressed) are cleared after each read. */
  read(): InputState;
  /** Touch controls show the play buttons in 'play', a SKIP button and tap-to-advance in 'scene', nothing in 'menu'. */
  setMode(mode: InputMode): void;
  /** Relabels the touch act button for what it would do now (BONK / HIDE / LEAVE / OPEN). Cheap to call every frame. */
  setActLabel(ctx: ActContext): void;
  dispose(): void;
}

/** A game action that is pressed as an edge. The mode decides which edges a snapshot reports. */
export type Edge = 'act' | 'throw' | 'radio' | 'pause' | 'advance' | 'skip';

/** Extra input merged into a snapshot: gamepad sticks, touch joystick, touch STILL button. */
export interface Extra {
  moveX?: number;
  moveZ?: number;
  ornament?: boolean;
}

export interface KeyState {
  down(code: string): void;
  up(code: string): void;
  /** Drops every held key (window lost focus). */
  blur(): void;
  /** Presses an action edge directly (gamepad buttons, touch buttons, taps). */
  press(edge: Edge): void;
  /** Flips the crawl toggle. */
  toggleCrawl(): void;
  /** Forgets pending edges (mode changed). */
  clearEdges(): void;
  /** Builds one InputState for the mode, then clears the edge flags. */
  snapshot(mode: InputMode, extra?: Extra): InputState;
}

const MOVE_KEYS: Partial<Record<string, [number, number]>> = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

const EDGE_KEYS: Partial<Record<string, Edge[]>> = {
  KeyE: ['act', 'advance'],
  Space: ['act', 'advance'],
  Enter: ['advance'],
  KeyF: ['throw'],
  KeyR: ['radio'],
  Escape: ['pause', 'skip'],
  KeyP: ['pause'],
};

/** Every key the game uses. The window listener calls preventDefault on these. */
export const GAME_KEYS: ReadonlySet<string> = new Set([
  ...Object.keys(MOVE_KEYS), ...Object.keys(EDGE_KEYS), 'KeyC', 'KeyQ',
]);

/** Pure keyboard state: held keys, pending edges and the crawl toggle. */
export function createKeyState(): KeyState {
  const held = new Set<string>();
  const pending = new Set<Edge>();
  let crawl = false;

  return {
    down(code) {
      if (code === 'KeyC') { crawl = !crawl; return; }
      if (MOVE_KEYS[code] || code === 'KeyQ') held.add(code);
      for (const e of EDGE_KEYS[code] ?? []) pending.add(e);
    },
    up(code) {
      held.delete(code);
    },
    blur() {
      held.clear();
    },
    press(edge) {
      pending.add(edge);
    },
    toggleCrawl() {
      crawl = !crawl;
    },
    clearEdges() {
      pending.clear();
    },
    snapshot(mode, extra) {
      let mx = extra?.moveX ?? 0;
      let mz = extra?.moveZ ?? 0;
      for (const code of held) {
        const m = MOVE_KEYS[code];
        if (m) { mx += m[0]; mz += m[1]; }
      }
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }

      const scene = mode === 'scene';
      const has = (e: Edge) => pending.has(e);
      const state: InputState = {
        moveX: mx,
        moveZ: mz,
        crawl,
        ornament: held.has('KeyQ') || !!extra?.ornament,
        actPressed: !scene && has('act'),
        throwPressed: !scene && has('throw'),
        radioPressed: !scene && has('radio'),
        pausePressed: !scene && has('pause'),
        advancePressed: scene && has('advance'),
        skipPressed: scene && has('skip'),
      };
      pending.clear();
      return state;
    },
  };
}

const JOY_RADIUS = 50;
const JOY_DEADZONE = 0.15;
const PAD_DEADZONE = 0.2;

function touchEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  if (/[?&]touch=1\b/.test(window.location.search)) return true;
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, css: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.style.cssText = css;
  parent?.appendChild(node);
  return node;
}

const BTN_CSS = 'position:absolute;box-sizing:border-box;display:flex;align-items:center;justify-content:center;'
  + 'border-radius:50%;border:2px solid #7dffa0;background:rgba(8,32,18,0.55);color:#d8ffe4;'
  + 'font:700 14px ui-monospace,Consolas,monospace;letter-spacing:1px;touch-action:none;user-select:none;'
  + '-webkit-user-select:none;-webkit-tap-highlight-color:transparent;pointer-events:auto;';
const ACT_LABELS: Record<ActContext, string> = { bonk: 'BONK', open: 'OPEN', hide: 'HIDE', leave: 'LEAVE' };
const BTN_IDLE = 'rgba(8,32,18,0.55)';
const BTN_ACTIVE = 'rgba(125,255,160,0.5)';

interface Touch {
  /** Joystick vector and the STILL button, read each frame. */
  state(): { moveX: number; moveZ: number; ornament: boolean };
  /** Shows the crawl button as active or idle. */
  syncCrawl(on: boolean): void;
  /** Relabels the BONK button for the act context. */
  setActLabel(ctx: ActContext): void;
  /** Shows the controls that belong to a mode. */
  setMode(mode: InputMode): void;
  dispose(): void;
}

function buildTouch(ui: HTMLElement, keys: KeyState): Touch {
  const root = make('div', 'position:absolute;inset:0;pointer-events:none;touch-action:none;user-select:none;'
    + '-webkit-user-select:none;font-family:ui-monospace,Consolas,monospace;', ui);
  root.dataset.hedgeInput = 'touch';
  const playLayer = make('div', 'position:absolute;inset:0;pointer-events:none;', root);

  // Floating joystick: the left 45% of the screen; the base appears where the thumb lands.
  const zone = make('div', 'position:absolute;left:0;top:0;width:45%;height:100%;pointer-events:auto;touch-action:none;', playLayer);
  const base = make('div', 'position:absolute;width:120px;height:120px;margin:-60px 0 0 -60px;box-sizing:border-box;'
    + 'border-radius:50%;border:2px solid #7dffa0;background:rgba(8,32,18,0.35);display:none;pointer-events:none;', playLayer);
  const knob = make('div', 'position:absolute;left:32px;top:32px;width:56px;height:56px;box-sizing:border-box;border-radius:50%;'
    + 'border:2px solid #7dffa0;background:rgba(125,255,160,0.45);', base);

  let moveX = 0;
  let moveZ = 0;
  let joyId: number | null = null;
  let joyX = 0;
  let joyY = 0;
  const stillIds = new Set<number>();

  zone.addEventListener('pointerdown', (e) => {
    if (joyId !== null) return;
    e.preventDefault();
    joyId = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    const r = root.getBoundingClientRect();
    joyX = e.clientX;
    joyY = e.clientY;
    base.style.left = `${e.clientX - r.left}px`;
    base.style.top = `${e.clientY - r.top}px`;
    base.style.display = '';
    knob.style.transform = 'translate(0px,0px)';
    moveX = 0;
    moveZ = 0;
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyId) return;
    const dx = e.clientX - joyX;
    const dy = e.clientY - joyY;
    const len = Math.hypot(dx, dy);
    const ux = len > 0 ? dx / len : 0;
    const uy = len > 0 ? dy / len : 0;
    const clamped = Math.min(len, JOY_RADIUS);
    knob.style.transform = `translate(${ux * clamped}px,${uy * clamped}px)`;
    const mag = clamped / JOY_RADIUS;
    if (mag < JOY_DEADZONE) {
      moveX = 0;
      moveZ = 0;
    } else {
      const m = (mag - JOY_DEADZONE) / (1 - JOY_DEADZONE);
      moveX = ux * m;
      moveZ = uy * m; // screen down is +z
    }
  });
  const joyEnd = (e: PointerEvent) => {
    if (e.pointerId !== joyId) return;
    joyId = null;
    moveX = 0;
    moveZ = 0;
    base.style.display = 'none';
  };
  zone.addEventListener('pointerup', joyEnd);
  zone.addEventListener('pointercancel', joyEnd);

  // Buttons. Each one captures its pointer, so multitouch (joystick + a button) works.
  const button = (label: string, size: number, pos: string, fontPx: number,
    onDown: (id: number) => void, onUp?: (id: number) => void): HTMLDivElement => {
    const b = make('div', `${BTN_CSS}width:${size}px;height:${size}px;${pos}font-size:${fontPx}px;`, playLayer);
    b.textContent = label;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      onDown(e.pointerId);
    });
    const up = (e: PointerEvent) => onUp?.(e.pointerId);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    return b;
  };

  const safe = (side: 'left' | 'right' | 'top' | 'bottom', px: number) =>
    `${side}:calc(env(safe-area-inset-${side},0px) + ${px}px);`;

  // Top-left: radio and pause, under the HUD life bar.
  button('RADIO', 48, safe('left', 16) + safe('top', 64), 10, () => keys.press('radio'));
  button('II', 48, safe('left', 72) + safe('top', 64), 14, () => keys.press('pause'));

  // Thumb arc, bottom right.
  const bonkBtn = button('BONK', 80, `${safe('right', 12)}${safe('bottom', 12)}`, 14, () => keys.press('act'));
  button('THROW', 64, `${safe('right', 104)}${safe('bottom', 24)}`, 14, () => keys.press('throw'));
  const crawlBtn = button('CRAWL', 64, `${safe('right', 24)}${safe('bottom', 104)}`, 12, () => keys.toggleCrawl());
  crawlBtn.style.background = BTN_IDLE;
  button('STILL', 64, `${safe('right', 100)}${safe('bottom', 100)}`, 12,
    (id) => stillIds.add(id), (id) => stillIds.delete(id));

  // Scene / radio mode: a SKIP button bottom-right; a tap anywhere else advances (window listener in createInput).
  const sceneLayer = make('div', 'position:absolute;inset:0;pointer-events:none;display:none;', root);
  const skipBtn = make('div', `${BTN_CSS}border-radius:24px;width:88px;height:48px;font-size:13px;`
    + `${safe('right', 12)}${safe('bottom', 12)}`, sceneLayer);
  skipBtn.textContent = 'SKIP ▸▸';
  skipBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation(); // not also an advance tap
    keys.press('skip');
  });

  let crawlShown = false;
  let actLabel: ActContext | null = null;

  return {
    state() {
      return { moveX, moveZ, ornament: stillIds.size > 0 };
    },
    syncCrawl(on) {
      if (on === crawlShown) return;
      crawlShown = on;
      crawlBtn.style.background = on ? BTN_ACTIVE : BTN_IDLE;
    },
    setActLabel(ctx) {
      if (ctx === actLabel) return;
      actLabel = ctx;
      const amber = ctx === 'hide' || ctx === 'leave';
      bonkBtn.textContent = ACT_LABELS[ctx];
      bonkBtn.style.borderColor = amber ? '#ffcf5a' : '#7dffa0';
    },
    setMode(mode) {
      root.style.display = mode === 'menu' ? 'none' : '';
      playLayer.style.display = mode === 'play' ? '' : 'none';
      sceneLayer.style.display = mode === 'scene' ? '' : 'none';
      if (mode !== 'play') {
        joyId = null;
        moveX = 0;
        moveZ = 0;
        base.style.display = 'none';
        stillIds.clear();
      }
    },
    dispose() {
      root.remove();
    },
  };
}

export function createInput(ui: HTMLElement): Input {
  const keys = createKeyState();
  let mode: InputMode = 'play';
  const touch: Touch | null = touchEnabled() ? buildTouch(ui, keys) : null;
  touch?.setMode(mode);

  // Gamepad: polled in read(). Remember last buttons to detect edges.
  let lastButtons: boolean[] = [];
  const pollPad = (): Required<Extra> => {
    const out = { moveX: 0, moveZ: 0, ornament: false };
    const pads = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
      ? navigator.getGamepads() : [];
    let pad: Gamepad | null = null;
    for (const p of pads) {
      if (p && p.connected) { pad = p; break; }
    }
    if (!pad) {
      lastButtons = [];
      return out;
    }
    const pressed = (i: number) => !!pad.buttons[i]?.pressed;
    const edge = (i: number) => pressed(i) && !lastButtons[i];
    if (edge(0)) { keys.press('act'); keys.press('advance'); } // A
    if (edge(2)) keys.press('throw'); // X
    if (edge(3)) keys.press('radio'); // Y
    if (edge(1)) keys.toggleCrawl(); // B
    if (edge(9)) keys.press('pause'); // Start
    if (edge(8)) keys.press('skip'); // Back / Select
    lastButtons = pad.buttons.map((b) => !!b.pressed);

    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    out.moveX = Math.abs(ax) > PAD_DEADZONE ? ax : 0;
    out.moveZ = Math.abs(ay) > PAD_DEADZONE ? ay : 0;
    if (pressed(12)) out.moveZ -= 1; // d-pad up
    if (pressed(13)) out.moveZ += 1; // d-pad down
    if (pressed(14)) out.moveX -= 1; // d-pad left
    if (pressed(15)) out.moveX += 1; // d-pad right
    out.ornament = pressed(4) || pressed(7); // LB or RT
    return out;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    keys.down(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (!GAME_KEYS.has(e.code)) return;
    keys.up(e.code);
  };
  const onBlur = () => keys.blur();
  const onPointer = () => {
    if (mode === 'scene') keys.press('advance');
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pointerdown', onPointer);
  }

  return {
    read() {
      const pad = pollPad();
      const t = touch?.state() ?? { moveX: 0, moveZ: 0, ornament: false };
      const state = keys.snapshot(mode, {
        moveX: pad.moveX + t.moveX,
        moveZ: pad.moveZ + t.moveZ,
        ornament: pad.ornament || t.ornament,
      });
      touch?.syncCrawl(state.crawl);
      return state;
    },
    setActLabel(ctx) {
      touch?.setActLabel(ctx);
    },
    setMode(next) {
      mode = next;
      keys.clearEdges();
      touch?.setMode(next);
    },
    dispose() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
        window.removeEventListener('pointerdown', onPointer);
      }
      touch?.dispose();
    },
  };
}
