// Input (U3): keyboard, mouse and gamepad, merged with touch and the build sheet into one InputState per frame.
import type * as THREE from 'three';
import { firstPad } from '@lawn/gamepad';
import type { InputState, Sim, Terrain, Vec2, Vec3 } from './types';
import type { Settings } from './settings';
import type { BuildUiState, PanelId, Panels, TouchState } from './ui/types';
import type { CameraInput, CameraRig } from './view/types';
import { pickGround } from './view/pick';

export interface InputCtx {
  canvas: HTMLCanvasElement; camera: THREE.PerspectiveCamera; rig: CameraRig; terrain: Terrain; sim: Sim;
  touch: TouchState; buildUi: BuildUiState; cam: CameraInput; settings: Settings; panels: Panels;
}

const FORWARD_KEYS = ['KeyW', 'ArrowUp'];
const BACK_KEYS = ['KeyS', 'ArrowDown'];
const LEFT_KEYS = ['KeyA', 'ArrowLeft'];
const RIGHT_KEYS = ['KeyD', 'ArrowRight'];
const PREVENT_KEYS = ['Tab', 'Space'];

const DOUBLE_TAP_MS = 300;
const PAD_DEAD = 0.15;          // stick deadzone
const PAD_TRIGGER_DEAD = 0.05;  // trigger deadzone
const PAD_AIM_SPEED = 3;        // m/s, right stick while building
const PAD_CAM_PX = 600;         // px/s of camera orbit at full right stick
const DRAG_CLICK_PX = 5;        // a right press that moves less than this is a click (cancels a build)
const PAD_BUTTONS = 16;

// Standard gamepad mapping (W3C).
const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, LT: 6, RT: 7, View: 8, Menu: 9, L3: 10, Up: 12, Down: 13 };

/** Move on the ground from a stick (x right, y forward) relative to the camera yaw. Yaw f faces (sin f, cos f). */
export function cameraRelative(stick: Vec2, yaw: number): Vec2 {
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = -Math.cos(yaw), rz = Math.sin(yaw);
  return [rx * stick[0] + fx * stick[1], rz * stick[0] + fz * stick[1]];
}

/** True when the second press (at nowMs) follows the previous one (prevMs) within windowMs. */
export function isDoubleTap(prevMs: number, nowMs: number, windowMs = DOUBLE_TAP_MS): boolean {
  const gap = nowMs - prevMs;
  return gap > 0 && gap <= windowMs;
}

function deadzone(x: number, y: number): Vec2 {
  const m = Math.hypot(x, y);
  if (m < PAD_DEAD) return [0, 0];
  const s = Math.min(1, (m - PAD_DEAD) / (1 - PAD_DEAD)) / m;
  return [x * s, y * s];
}

export function createInput(c: InputCtx): { read(dt: number): InputState } {
  const held = new Set<string>();
  // Cumulative counters (the rules compare them with their own ack values).
  const cnt = { interact: 0, setDown: 0, eat: 0, open: 0, rotate: 0, confirm: 0, cancel: 0 };
  let lastWDown = -Infinity;
  let wHurry = false;
  let padPrev = new Set<number>();

  // Mouse state.
  let mouseNdc: [number, number] | null = null;
  let mouseDirty = false;
  let dragBtn = -1;
  let dragMoved = 0;
  // Ground aim (x, z) while building from the mouse or the pad; null = the sim's default (2 m ahead).
  let aimXZ: [number, number] | null = null;

  const isOpen = () => c.panels.current() !== null;
  const togglePanel = (p: PanelId) => {
    if (c.panels.current() === p) c.panels.close();
    else c.panels.open(p);
  };
  const pauseToggle = () => {
    const cur = c.panels.current();
    if (cur === 'pause') c.panels.close();
    else if (cur === null) c.panels.open('pause');
  };
  // Esc: build open -> cancel, panel open -> close, else pause.
  const escape = () => {
    if (c.sim.build.open) cnt.cancel += 1;
    else if (isOpen()) c.panels.close();
    else c.panels.open('pause');
  };

  const onDown = (e: KeyboardEvent) => {
    if (PREVENT_KEYS.includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape') { escape(); return; }
    if (e.code === 'Tab') { togglePanel('pack'); return; }
    if (e.code === 'KeyM') { togglePanel('map'); return; }
    if (e.code === 'KeyP') { pauseToggle(); return; }
    if (isOpen()) return;
    held.add(e.code);
    if (e.code === 'KeyW') {
      if (isDoubleTap(lastWDown, e.timeStamp)) wHurry = true;
      lastWDown = e.timeStamp;
    }
    if (e.code === 'KeyF') cnt.interact += 1;
    if (e.code === 'KeyG') cnt.setDown += 1;
    if (e.code === 'KeyC') cnt.eat += 1;
    if (e.code === 'KeyB' && !c.sim.build.open) cnt.open += 1;
    if (e.code === 'KeyR' && c.sim.build.open) cnt.rotate += 1;
  };
  const onUp = (e: KeyboardEvent) => {
    held.delete(e.code);
    if (e.code === 'KeyW') wHurry = false;
  };
  const onBlur = () => {
    held.clear();
    wHurry = false;
    dragBtn = -1;
  };

  // Pointer position as normalised device coordinates over the canvas.
  const ndcOf = (e: MouseEvent): [number, number] => {
    const r = c.canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
  };
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    mouseNdc = ndcOf(e);
    mouseDirty = true;
    dragBtn = -1;
    if (isOpen()) return;
    dragBtn = e.button;
    dragMoved = 0;
    if (e.button === 0 && c.sim.build.open) cnt.confirm += 1;
    if (e.button === 1 && c.sim.build.open) {
      cnt.rotate += 1;
      e.preventDefault();
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    mouseNdc = ndcOf(e);
    mouseDirty = true;
    if (dragBtn < 0) return;
    dragMoved += Math.abs(e.movementX) + Math.abs(e.movementY);
    const orbit = dragBtn === 2 || (dragBtn === 0 && !c.sim.build.open);
    if (orbit) {
      c.cam.dx += e.movementX;
      c.cam.dy += e.movementY;
    }
  };
  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return;
    if (dragBtn === 2 && dragMoved < DRAG_CLICK_PX && c.sim.build.open) cnt.cancel += 1;
    dragBtn = -1;
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    c.cam.zoom += Math.sign(e.deltaY);
  };
  const onContext = (e: Event) => e.preventDefault();

  window.addEventListener('keydown', onDown);
  window.addEventListener('keyup', onUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  c.canvas.addEventListener('pointerdown', onPointerDown);
  c.canvas.addEventListener('wheel', onWheel, { passive: false });
  c.canvas.addEventListener('contextmenu', onContext);

  const any = (keys: string[]) => keys.some((k) => held.has(k));

  return {
    read(dt: number): InputState {
      const open = isOpen();
      const yaw = c.rig.yaw();
      const building = c.sim.build.open;
      const pad = firstPad();
      const padDown = (i: number) => !!pad?.buttons[i]?.pressed;
      const padRose = (i: number) => padDown(i) && !padPrev.has(i);
      const padAxis = (i: number) => pad?.axes[i] ?? 0;

      // Gamepad buttons that work with or without a panel open.
      if (padRose(PAD.View)) togglePanel('pack');
      if (padRose(PAD.Menu)) pauseToggle();
      if (padRose(PAD.Up)) togglePanel('map');
      if (padRose(PAD.B)) {
        if (building) cnt.cancel += 1;
        else if (open) c.panels.close();
      }
      if (!open) {
        if (padRose(PAD.A)) {
          if (building) cnt.confirm += 1;
          else cnt.interact += 1;
        }
        if (padRose(PAD.X)) cnt.setDown += 1;
        if (padRose(PAD.Y) && !building) cnt.open += 1;
        if (padRose(PAD.Down)) cnt.eat += 1;
      }

      let f = 0;
      let r = 0;
      let lean = 0;
      let brace = false;
      let hurry = false;
      let move: Vec2 = [0, 0];
      if (!open) {
        if (any(FORWARD_KEYS)) f += 1;
        if (any(BACK_KEYS)) f -= 1;
        if (any(RIGHT_KEYS)) r += 1;
        if (any(LEFT_KEYS)) r -= 1;
        lean = (held.has('KeyE') ? 1 : 0) - (held.has('KeyQ') ? 1 : 0);
        brace = held.has('ShiftLeft') || held.has('ShiftRight');
        hurry = held.has('Space') || wHurry;

        // Left stick: x right, y forward (pad y is down-positive).
        const [px, py] = deadzone(padAxis(0), -padAxis(1));
        let sx = r + px;
        let sy = f + py;
        const len = Math.hypot(sx, sy);
        if (len > 1) {
          sx /= len;
          sy /= len;
        }
        move = cameraRelative([sx, sy], yaw);

        const trig = (pad?.buttons[PAD.RT]?.value ?? 0) - (pad?.buttons[PAD.LT]?.value ?? 0);
        if (Math.abs(trig) > PAD_TRIGGER_DEAD) lean = Math.max(-1, Math.min(1, lean + trig));
        if (padDown(PAD.LB)) brace = true;
        if (padDown(PAD.L3)) hurry = true;

        // Right stick: camera orbit, or the ground aim while building.
        const [rx, ryDown] = deadzone(padAxis(2), padAxis(3));
        if (building) {
          if ((rx !== 0 || ryDown !== 0) && aimXZ === null) {
            const [x, , z] = c.sim.carrier.pos;
            aimXZ = [x + 2 * Math.sin(yaw), z + 2 * Math.cos(yaw)];
          }
          if (aimXZ !== null && (rx !== 0 || ryDown !== 0)) {
            const [ax, az] = cameraRelative([rx, -ryDown], yaw);
            aimXZ = [aimXZ[0] + ax * PAD_AIM_SPEED * dt, aimXZ[1] + az * PAD_AIM_SPEED * dt];
          }
        } else {
          c.cam.dx += rx * PAD_CAM_PX * dt;
          c.cam.dy += ryDown * PAD_CAM_PX * dt;
        }
      }

      // Mouse aim while building: recomputed when the mouse has moved.
      if (!building) aimXZ = null;
      else if (mouseDirty && mouseNdc && !c.touch.active) {
        const p = pickGround(c.camera, c.terrain, mouseNdc[0], mouseNdc[1]);
        if (p) aimXZ = [p[0], p[2]];
      }
      mouseDirty = false;

      // Touch overlays (only while no panel is open).
      const t = c.touch;
      if (t.active && !open) {
        if (t.move[0] !== 0 || t.move[1] !== 0) move = cameraRelative(t.move, yaw);
        if (t.lean !== 0) lean = t.lean;
        if (t.brace) brace = true;
        if (t.hurry) hurry = true;
      }
      const mlen = Math.hypot(move[0], move[1]);
      if (mlen > 1) move = [move[0] / mlen, move[1] / mlen];

      // Build fields: the touch sheet wins for aim on touch, the mouse or pad aim otherwise.
      const b = c.buildUi;
      let aim: Vec3 | null = null;
      let aimB: Vec3 | null = null;
      if (building) {
        if (t.active) {
          aim = b.aim;
          aimB = b.aimB;
        } else if (aimXZ) {
          aim = [aimXZ[0], c.terrain.heightAt(aimXZ[0], aimXZ[1]), aimXZ[1]];
        }
      }

      // Remember which pad buttons are down for the edge detection next frame.
      padPrev = new Set<number>();
      for (let i = 0; i < PAD_BUTTONS; i++) if (padDown(i)) padPrev.add(i);

      return {
        move,
        lean,
        brace,
        hurry,
        interact: cnt.interact + t.interact,
        setDown: cnt.setDown + t.setDown,
        eat: cnt.eat,
        build: {
          open: cnt.open + b.open,
          rotate: cnt.rotate + b.rotate,
          confirm: cnt.confirm + b.confirm,
          cancel: cnt.cancel + b.cancel,
          kind: b.kind,
          msg: b.msg,
          aim,
          aimB,
        },
      };
    },
  };
}
