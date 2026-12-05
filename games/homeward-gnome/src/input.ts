// Keyboard input (E0.5): move, lean, brace, hurry, interact, set down, eat. Gamepad, mouse and build input come in E1 U3.
import type * as THREE from 'three';
import type { InputState, Sim, Terrain } from './types';
import type { Settings } from './settings';
import type { BuildUiState, Panels, TouchState } from './ui/types';
import type { CameraInput, CameraRig } from './view/types';

export interface InputCtx {
  canvas: HTMLCanvasElement; camera: THREE.PerspectiveCamera; rig: CameraRig; terrain: Terrain; sim: Sim;
  touch: TouchState; buildUi: BuildUiState; cam: CameraInput; settings: Settings; panels: Panels;
}

const FORWARD_KEYS = ['KeyW', 'ArrowUp'];
const BACK_KEYS = ['KeyS', 'ArrowDown'];
const LEFT_KEYS = ['KeyA', 'ArrowLeft'];
const RIGHT_KEYS = ['KeyD', 'ArrowRight'];
const PREVENT_KEYS = ['Tab', 'Space'];

export function createInput(c: InputCtx): { read(dt: number): InputState } {
  const held = new Set<string>();
  let interact = 0;
  let setDown = 0;
  let eat = 0;

  const isOpen = () => c.panels.current() !== null;

  const onDown = (e: KeyboardEvent) => {
    if (PREVENT_KEYS.includes(e.code)) e.preventDefault();
    if (e.code === 'Escape') {
      if (isOpen()) c.panels.close();
      return;
    }
    if (isOpen()) return;
    if (e.repeat) return;
    held.add(e.code);
    if (e.code === 'KeyF') interact += 1;
    if (e.code === 'KeyG') setDown += 1;
    if (e.code === 'KeyC') eat += 1;
  };
  const onUp = (e: KeyboardEvent) => {
    held.delete(e.code);
  };
  const onBlur = () => held.clear();

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', onBlur);

  const any = (keys: string[]) => keys.some((k) => held.has(k));

  return {
    read(_dt: number): InputState {
      const open = isOpen();
      const yaw = c.rig.yaw();
      const fwd = [Math.sin(yaw), Math.cos(yaw)];
      const right = [-Math.cos(yaw), Math.sin(yaw)];

      let f = 0;
      let r = 0;
      let lean = 0;
      let brace = false;
      let hurry = false;
      if (!open) {
        if (any(FORWARD_KEYS)) f += 1;
        if (any(BACK_KEYS)) f -= 1;
        if (any(RIGHT_KEYS)) r += 1;
        if (any(LEFT_KEYS)) r -= 1;
        lean = (held.has('KeyE') ? 1 : 0) - (held.has('KeyQ') ? 1 : 0);
        brace = held.has('ShiftLeft') || held.has('ShiftRight');
        hurry = held.has('Space');
      }

      let mx = fwd[0] * f + right[0] * r;
      let mz = fwd[1] * f + right[1] * r;
      let inputInteract = interact;
      let inputSetDown = setDown;
      let inputEat = eat;

      const t = c.touch;
      if (t.active && !open) {
        if (t.move[0] !== 0 || t.move[1] !== 0) {
          // touch move is screen space: x right, y forward
          mx = right[0] * t.move[0] + fwd[0] * t.move[1];
          mz = right[1] * t.move[0] + fwd[1] * t.move[1];
        }
        if (t.lean !== 0) lean = t.lean;
        if (t.brace) brace = true;
        if (t.hurry) hurry = true;
        inputInteract += t.interact;
        inputSetDown += t.setDown;
      }

      const len = Math.hypot(mx, mz);
      if (len > 1) {
        mx /= len;
        mz /= len;
      }

      return {
        move: [mx, mz],
        lean,
        brace,
        hurry,
        interact: inputInteract,
        setDown: inputSetDown,
        eat: inputEat,
        build: { open: 0, rotate: 0, confirm: 0, cancel: 0, kind: null, msg: 0, aim: null, aimB: null },
      };
    },
  };
}
