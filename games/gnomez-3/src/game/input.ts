// Keyboard, gamepad and touch input folded into one InputFrame. E1 stub; E5.1 fills it, E8.5 adds the drive mode.
// Nothing here touches the DOM at import time: createInput() does all the work, so this module loads in node.
import type { InputFrame } from './types';
import { firstPad, type PadLike } from '@lawn/gamepad';

export function emptyInput(source: InputFrame['source'] = 'keyboard'): InputFrame {
  return {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0,
    sprint: false, crouch: false, jumpVault: false, use: false, attack: false, aim: false,
    map: false, board: false, enterExit: false,
    steer: 0, throttle: 0, brake: 0, handbrake: false, source,
  };
}

const MOUSE_RAD_PER_PX = 0.0035;      // pointer-locked mouse, and an unlocked LMB drag
const TOUCH_RAD_PER_PX = 0.006;       // right-half touch drag
const KEY_LOOK_RAD_S = 1.8;           // Comma / Period
const PAD_LOOK_RAD_S = 2.6;           // right stick
const PAD_DEADZONE = 0.15;
const STICK_RADIUS_PX = 56;
const STICK_DEADZONE = 0.1;
const WALK_SCALE = 0.4;
const DT_MIN = 0.001, DT_MAX = 0.1;
const LOOK_DRAG_SLOP_PX = 4;          // a click that dragged further than this does not lock the pointer

/** Rescale a 2D stick vector past a radial deadzone. Magnitude 0 below `dz`, 1 at full tilt, never above 1. */
export function radialDeadzone(x: number, y: number, dz: number): { x: number; y: number } {
  const m = Math.hypot(x, y);
  if (!(m > dz) || !(dz < 1)) return { x: 0, y: 0 };
  const scaled = Math.min(1, (m - dz) / (1 - dz));
  return { x: (x / m) * scaled, y: (y / m) * scaled };
}

/** WASD and arrow keys as a stick. Up/W = forward (+y), D/Right = right (+x). Diagonals are unit length; walk scales to 0.4. */
export function keyboardAxes(keys: ReadonlySet<string>, walk: boolean): { x: number; y: number } {
  const has = (...codes: string[]): boolean => codes.some((c) => keys.has(c));
  let x = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
  let y = (has('KeyW', 'ArrowUp') ? 1 : 0) - (has('KeyS', 'ArrowDown') ? 1 : 0);
  const m = Math.hypot(x, y);
  if (m > 0) { x /= m; y /= m; }
  if (walk) { x *= WALK_SCALE; y *= WALK_SCALE; }
  return { x, y };
}

/**
 * A floating touch stick. `dx`/`dy` are the finger's offset from the stick centre in SCREEN pixels
 * (dy positive = finger moved down). The result uses the moveX/moveY convention: a drag UP gives y +1.
 * Clamped to the radius, then the deadzone (a fraction of the radius) is applied.
 */
export function touchStick(dx: number, dy: number, radiusPx: number, deadzone: number): { x: number; y: number } {
  if (!(radiusPx > 0)) return { x: 0, y: 0 };
  let x = dx / radiusPx, y = -dy / radiusPx;
  const m = Math.hypot(x, y);
  if (m > 1) { x /= m; y /= m; }
  return radialDeadzone(x, y, deadzone);
}

type Latch = 'use' | 'map' | 'board' | 'enterExit' | 'jumpVault';
const LATCH_KEYS: Record<string, Latch> = { KeyE: 'use', KeyM: 'map', KeyB: 'board', KeyF: 'enterExit', Space: 'jumpVault' };
const PREVENT_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const TRIGGER_DEAD = 0.05;            // analog triggers (LT/RT) below this read as released

/**
 * Drive-mode keyboard: A/D or arrows steer (+1 right), W/Up throttle, S/Down brake, Space holds the handbrake.
 * Steer is -1..1; throttle, brake and handbrake are 0/1 and 0/1 flags from the held keys only.
 */
export function driveKeys(keys: ReadonlySet<string>): { steer: number; throttle: number; brake: number; handbrake: boolean } {
  const has = (...codes: string[]): boolean => codes.some((c) => keys.has(c));
  const steer = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0);
  return {
    steer,
    throttle: has('KeyW', 'ArrowUp') ? 1 : 0,
    brake: has('KeyS', 'ArrowDown') ? 1 : 0,
    handbrake: has('Space'),
  };
}

export function createInput(host: HTMLElement, ui: HTMLElement): {
  frame(): InputFrame;
  setMode(m: 'foot' | 'drive' | 'menu'): void;
  dispose(): void;
} {
  const win = window;
  const doc = document;
  const keys = new Set<string>();
  let mode: 'foot' | 'drive' | 'menu' = 'foot';
  const latch: Record<Latch, boolean> = { use: false, map: false, board: false, enterExit: false, jumpVault: false };
  let crouchOn = false;
  let touchTapThisFrame = false;

  // Mouse.
  let mouseAttack = false, mouseAim = false, dragging = false, dragMoved = 0, dragLastX = 0, dragLastY = 0;
  let lookAccX = 0, lookAccY = 0;       // radians since the last frame()

  // Touch.
  let touchSeen = false;
  let touchSprint = false, touchAttack = false, touchAim = false;
  // Drive-mode touch holds (the driving layout only).
  let touchSteerL = false, touchSteerR = false, touchGas = false, touchBrake = false, touchHand = false;
  let stickId = -1, stickCx = 0, stickCy = 0, stickDx = 0, stickDy = 0;
  let lookId = -1, lookLastX = 0, lookLastY = 0;

  // Gamepad edge tracking (12 buttons, index = standard layout).
  let padPrev: boolean[] = new Array(12).fill(false);

  let lastT = -1;
  const coarse = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const locked = (): boolean => doc.pointerLockElement === host;

  // ---- Touch UI (one container under #ui; the rest of #ui is never touched) ----
  const prevTouchAction = host.style.touchAction;
  host.style.touchAction = 'none';

  const container = doc.createElement('div');
  container.id = 'gz3-touch';
  container.style.cssText = 'position:fixed;inset:0;pointer-events:none;';

  const ring = doc.createElement('div');
  ring.style.cssText = `position:fixed;width:${STICK_RADIUS_PX * 2}px;height:${STICK_RADIUS_PX * 2}px;margin:-${STICK_RADIUS_PX}px 0 0 -${STICK_RADIUS_PX}px;`
    + 'border-radius:50%;border:2px solid rgba(255,255,255,.35);pointer-events:none;display:none;';
  const knob = doc.createElement('div');
  knob.style.cssText = 'position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;'
    + 'background:rgba(255,255,255,.35);pointer-events:none;display:none;';
  container.append(ring, knob);

  const BTN = 'position:fixed;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;'
    + 'border:2px solid rgba(255,255,255,.7);background:rgba(20,30,20,.45);color:#fff;'
    + 'font:600 13px system-ui,sans-serif;border-radius:50%;display:flex;align-items:center;justify-content:center;'
    + 'padding:0;margin:0;';
  const SAFE_R = 'env(safe-area-inset-right,0px)', SAFE_B = 'env(safe-area-inset-bottom,0px)', SAFE_L = 'env(safe-area-inset-left,0px)';

  /** A touch button. `onDown` runs on press, `onUp` on release (held buttons). */
  const mkBtn = (label: string, css: string, onDown: () => void, onUp?: () => void): HTMLButtonElement => {
    const b = doc.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = BTN + css;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch { /* capture is a nicety */ }
      touchTapThisFrame = true;
      onDown();
    });
    const up = (): void => { onUp?.(); };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    container.appendChild(b);
    return b;
  };
  const sized = (px: number): string => `width:${px}px;height:${px}px;`;
  const holdOf = (set: (v: boolean) => void): [() => void, () => void] => [() => set(true), () => set(false)];

  const [atkDown, atkUp] = holdOf((v) => { touchAttack = v; });
  mkBtn('Hit', sized(64) + `right:calc(16px + ${SAFE_R});bottom:calc(24px + ${SAFE_B});`, atkDown, atkUp);
  mkBtn('Use', sized(56) + `right:calc(152px + ${SAFE_R});bottom:calc(96px + ${SAFE_B});`, () => { latch.use = true; });
  const [runDown, runUp] = holdOf((v) => { touchSprint = v; });
  mkBtn('Run', sized(56) + `right:calc(88px + ${SAFE_R});bottom:calc(28px + ${SAFE_B});`, runDown, runUp);
  const crouchBtn = mkBtn('Duck', sized(56) + `right:calc(88px + ${SAFE_R});bottom:calc(92px + ${SAFE_B});`, () => { crouchOn = !crouchOn; });
  const syncCrouch = (): void => { crouchBtn.style.background = crouchOn ? 'rgba(255,255,255,.55)' : 'rgba(20,30,20,.45)'; };
  const [aimDown, aimUp] = holdOf((v) => { touchAim = v; });
  mkBtn('Aim', sized(56) + `left:calc(16px + ${SAFE_L});bottom:calc(24px + ${SAFE_B});`, aimDown, aimUp);
  mkBtn('Vault', sized(56) + `left:calc(16px + ${SAFE_L});bottom:calc(88px + ${SAFE_B});`, () => { latch.jumpVault = true; });
  mkBtn('Map', sized(48) + `right:calc(8px + ${SAFE_R});top:calc(36% + 0px);`, () => { latch.map = true; });
  mkBtn('Board', sized(48) + `right:calc(8px + ${SAFE_R});top:calc(36% + 56px);`, () => { latch.board = true; });
  mkBtn('Enter', sized(48) + `right:calc(8px + ${SAFE_R});top:calc(36% + 112px);`, () => { latch.enterExit = true; });
  const footBtns: HTMLElement[] = Array.from(container.querySelectorAll<HTMLElement>('button'));

  // Driving layout: steer pair bottom-left, Gas/Brake/Hand bottom-right, Exit where Enter sits.
  const [steerLDown, steerLUp] = holdOf((v) => { touchSteerL = v; });
  const [steerRDown, steerRUp] = holdOf((v) => { touchSteerR = v; });
  const [gasDown, gasUp] = holdOf((v) => { touchGas = v; });
  const [brakeDown, brakeUp] = holdOf((v) => { touchBrake = v; });
  const [handDown, handUp] = holdOf((v) => { touchHand = v; });
  const driveBtns: HTMLElement[] = [
    mkBtn('<', sized(64) + `left:calc(16px + ${SAFE_L});bottom:calc(24px + ${SAFE_B});`, steerLDown, steerLUp),
    mkBtn('>', sized(64) + `left:calc(96px + ${SAFE_L});bottom:calc(24px + ${SAFE_B});`, steerRDown, steerRUp),
    mkBtn('Gas', sized(80) + `right:calc(16px + ${SAFE_R});bottom:calc(24px + ${SAFE_B});`, gasDown, gasUp),
    mkBtn('Brake', sized(64) + `right:calc(104px + ${SAFE_R});bottom:calc(24px + ${SAFE_B});`, brakeDown, brakeUp),
    mkBtn('Hand', sized(56) + `right:calc(16px + ${SAFE_R});bottom:calc(112px + ${SAFE_B});`, handDown, handUp),
    mkBtn('Exit', sized(48) + `right:calc(8px + ${SAFE_R});top:calc(36% + 112px);`, () => { latch.enterExit = true; }),
  ];
  ui.appendChild(container);

  const setShown = (els: HTMLElement[], on: boolean): void => {
    for (const el of els) el.style.display = on ? 'flex' : 'none';
  };
  const applyLayout = (): void => {
    setShown(footBtns, mode === 'foot');
    setShown(driveBtns, mode === 'drive');
  };

  const applyVisibility = (): void => {
    container.style.display = mode !== 'menu' && (touchSeen || coarse()) ? '' : 'none';
    applyLayout();
  };
  applyVisibility();

  const showStick = (on: boolean): void => {
    ring.style.display = on ? '' : 'none';
    knob.style.display = on ? '' : 'none';
    ring.style.left = knob.style.left = `${stickCx}px`;
    ring.style.top = knob.style.top = `${stickCy}px`;
  };
  const markTouch = (): void => {
    if (!touchSeen) { touchSeen = true; applyVisibility(); }
  };

  // ---- Keyboard ----
  const typing = (): boolean => {
    const a = doc.activeElement as HTMLElement | null;
    if (!a) return false;
    return a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable === true;
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (typing()) return;
    if (PREVENT_KEYS.has(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    const l = LATCH_KEYS[e.code];
    // Space is the handbrake while driving (held, read from keys), not a vault.
    if (l && !(mode === 'drive' && l === 'jumpVault')) latch[l] = true;
    if (e.code === 'KeyC' && mode !== 'drive') crouchOn = !crouchOn;
  };
  const onKeyUp = (e: KeyboardEvent): void => { keys.delete(e.code); };

  // ---- Mouse ----
  const onHostMouseDown = (e: MouseEvent): void => {
    if (locked()) {
      if (e.button === 0) mouseAttack = true;
      else if (e.button === 2) mouseAim = true;
      return;
    }
    if (e.button === 0) {
      dragging = true; dragMoved = 0; dragLastX = e.clientX; dragLastY = e.clientY;
    }
  };
  const onHostClick = (): void => {
    if (locked() || dragMoved > LOOK_DRAG_SLOP_PX) return;
    try {
      const r = host.requestPointerLock?.() as unknown;
      if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => { /* refused: drag still looks */ });
    } catch { /* no pointer lock here */ }
  };
  const onHostContext = (e: Event): void => { e.preventDefault(); };
  const onWinMouseMove = (e: MouseEvent): void => {
    if (locked()) {
      lookAccX += e.movementX * MOUSE_RAD_PER_PX;
      lookAccY += e.movementY * MOUSE_RAD_PER_PX;
    } else if (dragging && (e.buttons & 1)) {
      const dx = e.clientX - dragLastX, dy = e.clientY - dragLastY;
      dragLastX = e.clientX; dragLastY = e.clientY;
      lookAccX += dx * MOUSE_RAD_PER_PX;
      lookAccY += dy * MOUSE_RAD_PER_PX;
      dragMoved += Math.abs(dx) + Math.abs(dy);
    }
  };
  const onWinMouseUp = (): void => { mouseAttack = false; mouseAim = false; dragging = false; };
  const onLockChange = (): void => { if (!locked()) { mouseAttack = false; mouseAim = false; } };

  // ---- Touch pointers ----
  const isTouch = (e: PointerEvent): boolean => e.pointerType === 'touch' || e.pointerType === 'pen';
  const onHostPointerDown = (e: PointerEvent): void => {
    if (!isTouch(e)) return;
    markTouch();
    if (e.clientX < win.innerWidth / 2) {
      if (mode === 'drive' || stickId !== -1) return;   // driving uses the buttons, not the floating stick
      stickId = e.pointerId; stickCx = e.clientX; stickCy = e.clientY; stickDx = 0; stickDy = 0;
      showStick(true);
    } else if (lookId === -1) {
      lookId = e.pointerId; lookLastX = e.clientX; lookLastY = e.clientY;
    }
  };
  const onWinPointerMove = (e: PointerEvent): void => {
    if (e.pointerId === stickId) {
      stickDx = e.clientX - stickCx; stickDy = e.clientY - stickCy;
      const kx = Math.max(-STICK_RADIUS_PX, Math.min(STICK_RADIUS_PX, stickDx));
      const ky = Math.max(-STICK_RADIUS_PX, Math.min(STICK_RADIUS_PX, stickDy));
      knob.style.left = `${stickCx + kx}px`;
      knob.style.top = `${stickCy + ky}px`;
    } else if (e.pointerId === lookId) {
      lookAccX += (e.clientX - lookLastX) * TOUCH_RAD_PER_PX;
      lookAccY += (e.clientY - lookLastY) * TOUCH_RAD_PER_PX;
      lookLastX = e.clientX; lookLastY = e.clientY;
    }
  };
  const onWinPointerEnd = (e: PointerEvent): void => {
    if (e.pointerId === stickId) { stickId = -1; stickDx = 0; stickDy = 0; showStick(false); }
    if (e.pointerId === lookId) lookId = -1;
  };

  // ---- Listeners ----
  win.addEventListener('keydown', onKeyDown);
  win.addEventListener('keyup', onKeyUp);
  win.addEventListener('blur', onBlurAll);
  win.addEventListener('mousemove', onWinMouseMove);
  win.addEventListener('mouseup', onWinMouseUp);
  win.addEventListener('pointermove', onWinPointerMove);
  win.addEventListener('pointerup', onWinPointerEnd);
  win.addEventListener('pointercancel', onWinPointerEnd);
  doc.addEventListener('pointerlockchange', onLockChange);
  host.addEventListener('mousedown', onHostMouseDown);
  host.addEventListener('click', onHostClick);
  host.addEventListener('contextmenu', onHostContext);
  host.addEventListener('pointerdown', onHostPointerDown);

  function onBlurAll(): void {
    keys.clear();
    mouseAttack = false; mouseAim = false; dragging = false;
  }

  const take = (k: Latch): boolean => { const v = latch[k]; latch[k] = false; return v; };

  const frame = (): InputFrame => {
    const now = performance.now();
    const dt = lastT < 0 ? 1 / 60 : Math.min(DT_MAX, Math.max(DT_MIN, (now - lastT) / 1000));
    lastT = now;

    // Gamepad read once per frame; edges from the previous frame.
    const pad: PadLike | null = firstPad();
    const padNow = Array.from({ length: 12 }, (_, i) => !!pad?.buttons[i]?.pressed);
    const rise = (i: number): boolean => padNow[i] && !padPrev[i];
    padPrev = padNow;
    if (mode === 'drive') {
      // Driving: B and X are the handbrake (held), Y is exit; A does not vault.
      if (rise(3)) latch.enterExit = true;
    } else {
      if (rise(1)) crouchOn = !crouchOn;
      if (rise(0)) latch.jumpVault = true;
      if (rise(2)) latch.use = true;
      if (rise(3)) latch.board = true;
    }
    if (rise(5)) latch.enterExit = true;
    if (rise(8)) latch.map = true;
    const padL = radialDeadzone(pad?.axes[0] ?? 0, -(pad?.axes[1] ?? 0), PAD_DEADZONE);   // up = forward
    const padR = radialDeadzone(pad?.axes[2] ?? 0, pad?.axes[3] ?? 0, PAD_DEADZONE);
    const padActive = padL.x !== 0 || padL.y !== 0 || padR.x !== 0 || padR.y !== 0 || padNow.some(Boolean);

    // Look: fold the accumulated radians into rad/s, plus the rate-based sources.
    const lookRadX = lookAccX, lookRadY = lookAccY;
    lookAccX = 0; lookAccY = 0;
    const keyLook = (keys.has('Period') ? 1 : 0) - (keys.has('Comma') ? 1 : 0);
    const lookX = lookRadX / dt + keyLook * KEY_LOOK_RAD_S + padR.x * PAD_LOOK_RAD_S;
    const lookY = lookRadY / dt + padR.y * PAD_LOOK_RAD_S;

    // Edge actions are read (and cleared) here, whatever the mode.
    const jumpVault = take('jumpVault'), use = take('use'), map = take('map'), board = take('board'), enterExit = take('enterExit');
    const tapped = touchTapThisFrame;
    touchTapThisFrame = false;
    syncCrouch();

    if (mode === 'menu') {
      return emptyInput('keyboard');
    }

    const stick = stickId !== -1 ? touchStick(stickDx, stickDy, STICK_RADIUS_PX, STICK_DEADZONE) : { x: 0, y: 0 };
    const kb = keyboardAxes(keys, keys.has('KeyX'));
    let moveX = kb.x + stick.x + padL.x;
    let moveY = kb.y + stick.y + padL.y;
    const mm = Math.hypot(moveX, moveY);
    if (mm > 1) { moveX /= mm; moveY /= mm; }

    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || touchSprint || padNow[6] || padNow[10];
    const attack = mouseAttack || touchAttack || padNow[7];
    const aim = mouseAim || touchAim || padNow[4];
    const touchActive = stickId !== -1 || lookId !== -1 || touchSprint || touchAttack || touchAim || tapped;
    const source: InputFrame['source'] = padActive ? 'gamepad' : touchActive ? 'touch' : 'keyboard';

    const out: InputFrame = {
      moveX, moveY, lookX, lookY,
      sprint, crouch: crouchOn, jumpVault, use, attack, aim, map, board, enterExit,
      steer: 0, throttle: 0, brake: 0, handbrake: false, source,
    };
    if (mode === 'drive') {
      // Keyboard and stick come through moveX/moveY; touch buttons and triggers override them.
      const dk = driveKeys(keys);
      const stickY = Math.max(-1, Math.min(1, stick.y + padL.y));
      const touchSteer = (touchSteerR ? 1 : 0) - (touchSteerL ? 1 : 0);
      out.steer = touchSteer !== 0 ? touchSteer : moveX;
      out.throttle = touchGas ? 1
        : (pad?.buttons[7]?.value ?? 0) > TRIGGER_DEAD ? (pad?.buttons[7]?.value ?? 0)
        : Math.max(dk.throttle, stickY, 0);
      out.brake = touchBrake ? 1
        : (pad?.buttons[6]?.value ?? 0) > TRIGGER_DEAD ? (pad?.buttons[6]?.value ?? 0)
        : Math.max(dk.brake, -stickY, 0);
      out.handbrake = dk.handbrake || touchHand || padNow[1] || padNow[2];
    }
    return out;
  };

  const setMode = (m: 'foot' | 'drive' | 'menu'): void => {
    mode = m;
    // Holds from the previous layout may never see their release once hidden: clear them.
    touchSteerL = false; touchSteerR = false; touchGas = false; touchBrake = false; touchHand = false;
    if (m === 'menu') {
      touchSprint = false; touchAttack = false; touchAim = false;
      if (stickId !== -1) { stickId = -1; stickDx = 0; stickDy = 0; showStick(false); }
      lookId = -1;
    }
    if (m === 'drive' && stickId !== -1) { stickId = -1; stickDx = 0; stickDy = 0; showStick(false); }
    applyVisibility();
  };

  const dispose = (): void => {
    win.removeEventListener('keydown', onKeyDown);
    win.removeEventListener('keyup', onKeyUp);
    win.removeEventListener('blur', onBlurAll);
    win.removeEventListener('mousemove', onWinMouseMove);
    win.removeEventListener('mouseup', onWinMouseUp);
    win.removeEventListener('pointermove', onWinPointerMove);
    win.removeEventListener('pointerup', onWinPointerEnd);
    win.removeEventListener('pointercancel', onWinPointerEnd);
    doc.removeEventListener('pointerlockchange', onLockChange);
    host.removeEventListener('mousedown', onHostMouseDown);
    host.removeEventListener('click', onHostClick);
    host.removeEventListener('contextmenu', onHostContext);
    host.removeEventListener('pointerdown', onHostPointerDown);
    host.style.touchAction = prevTouchAction;
    container.remove();
  };

  return { frame, setMode, dispose };
}
