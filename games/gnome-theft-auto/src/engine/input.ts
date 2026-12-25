import { Z } from '../ui/layers';
import { injectStyle } from '../core/dom';
// Keyboard, mouse (pointer lock, right-drag, right-button aim) and touch (stick, camera drag, on-screen buttons, Aim toggle, Gas / Brake pedals) folded into one InputState per frame.
import { currentTouchActivity, ensureActivityCss, onTouchActivityChange, setTouchActivity, type ActivityButton, type TouchActivity } from './activityMode';
import { createGamepad } from './gamepad';
import { KEYS, MOVE_KEYS } from './keys';
import { notePad } from '../ui/inputSource';
import { ensureButtonStyle, getTouchLayout } from '../ui/style';
import type { CameraMode, Input, InputState } from '../types';

const MOUSE_SENS = 0.0025;
const LOOK_SENS = 0.005;
const STICK_MAX = 50;
const LEFT_ZONE = 0.45;

// local on purpose: one argument, always clamps to -1..1 (core/math clamp takes lo and hi).
const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/**
 * Cluster placement: portrait keeps the corner stack, phone landscape (short screens) lays the rows side by side.
 * `.gta-low` holds the bottom row and the Brake / Gas pedals (drive mode): stacked in portrait; in landscape while
 * driving the cluster stacks again, with the pedals right of the bottom row, so the long single row does not grow.
 */
function ensureTouchStyle(): void {
  injectStyle('gta-touch-style', `
#gta-touch .gta-cluster{position:fixed;right:calc(env(safe-area-inset-right) + max(24px, 9vw));bottom:calc(env(safe-area-inset-bottom) + max(24px, 7vh));display:flex;flex-direction:column;align-items:flex-end;}
#gta-touch .gta-low{display:flex;flex-direction:column;gap:10px;align-items:flex-end;}
@media (max-height:500px){#gta-touch .gta-cluster{flex-direction:row;align-items:flex-end;bottom:calc(env(safe-area-inset-bottom) + max(16px,4vh));} #gta-touch .gta-cluster > div{flex-direction:row;}
body[data-mode="drive"] #gta-touch .gta-cluster{flex-direction:column;align-items:flex-start;}}
body[data-touch-layout="left-handed"] #gta-touch .gta-cluster{left:calc(env(safe-area-inset-left) + max(24px,9vw));right:auto;align-items:flex-start;}
body[data-touch-layout="minimal"] #gta-touch .gta-btn{transform:scale(.9);}
#gta-touch .gta-btn.gta-btn--off{display:none!important;}`);
}

// ---- The measured cluster top (R2-FX03) -------------------------------------------------------------------------
// One exported getter for everything that must stay above the touch buttons (the portrait drive framing in camera.ts,
// the boost bar in hud.ts, the chef's portrait camera). Measured on resize and whenever the cluster changes size, so
// reading it every frame costs nothing.
let clusterEl: HTMLElement | null = null;
let clusterTopPx: number | null = null;
let clusterDirty = true;

function measureCluster(): void {
  clusterDirty = false;
  clusterTopPx = null;
  if (!clusterEl || typeof window === 'undefined') return;
  const r = clusterEl.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return; // touch hidden (desktop, cutscene): no cluster on screen
  clusterTopPx = r.top;
}

/**
 * The top edge (CSS px from the top of the viewport) of the visible touch cluster's buttons, or null when the touch
 * controls are not on screen. Cheap: cached and re-measured only after a resize or a change of the cluster's size.
 */
export function touchClusterTop(): number | null {
  if (clusterDirty) measureCluster();
  return clusterTopPx;
}

function watchClusterTop(cluster: HTMLElement): void {
  clusterEl = cluster;
  clusterDirty = true;
  const dirty = (): void => {
    clusterDirty = true;
  };
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(dirty).observe(cluster);
  window.addEventListener('resize', dirty);
  window.addEventListener('orientationchange', dirty);
}

/** Marks the cached cluster top stale (the touch root was shown or hidden). */
function clusterTopStale(): void {
  clusterDirty = true;
}

/** The driving buttons a seat shot (riding as a passenger and shooting) hides from the cluster. */
export type SeatShotHidden = 'jump' | 'down' | 'horn' | 'boost' | 'radio' | 'banger' | 'gas' | 'brake';

/** Seat shot: only drive-mode buttons are hidden; Fire, Reload and Enter stay. Other modes hide nothing extra. */
export function seatShotHidden(mode: CameraMode, seatShot: boolean): SeatShotHidden[] {
  if (!seatShot || mode !== 'drive') return [];
  return ['jump', 'down', 'horn', 'boost', 'radio', 'banger', 'gas', 'brake'];
}

/** `handbrake` says whether the driving model uses one (the Arcade mode does not); it is asked again on `refresh()`. */
export function createInput(canvas: HTMLCanvasElement, ui: HTMLElement, opts: { handbrake?: () => boolean; hop?: () => boolean; canLock?: () => boolean } = {}): Input {
  const s: InputState = { moveX: 0, moveY: 0, lift: 0, jump: false, fire: false, enterExit: false, switchGun: false, reload: false, radio: false, banger: false, camYaw: 0, camPitch: 0, boost: false, horn: false };

  // ---- Keyboard ----------------------------------------------------------------------------------------------------
  const held = new Set<string>();
  const has = (...codes: string[]): boolean => codes.some((c) => held.has(c));

  window.addEventListener('keydown', (e) => {
    if (e.code === KEYS.jump || e.code.startsWith('Arrow')) e.preventDefault();
    held.add(e.code);
    if (e.repeat) return;
    switch (e.code) {
      case KEYS.jump: s.jump = true; break;
      case KEYS.enterExit: s.enterExit = true; break;
      // KEYS.switchGun (Q) is read by the weapon wheel itself (weaponWheel.ts): tap = next gun, hold = wheel.
      case KEYS.reload: s.reload = true; break;
      case KEYS.radio: s.radio = true; break;
      case KEYS.banger: s.banger = true; break;
      case KEYS.horn: s.horn = true; break;
    }
  });
  window.addEventListener('keyup', (e) => { held.delete(e.code); });

  // ---- Mouse -------------------------------------------------------------------------------------------------------
  let mouseFire = false;
  let mouseAim = false;
  let dragging = false;
  let aimToggle = false;
  let touchOn = false;
  let touchHidden = false;
  // Activity mode (activityMode.ts): the cluster shows only the buttons the activity keeps; holstered hides the combat ones.
  let activity: TouchActivity | null = currentTouchActivity();
  let holstered = false;
  // Seat shot (passenger shooting): the driving buttons are hidden; see seatShotHidden().
  let seatShot = false;

  const locked = (): boolean => document.pointerLockElement === canvas;

  canvas.style.touchAction = 'none';
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('click', () => {
    if (touchOn || locked() || (opts.canLock && !opts.canLock())) return;
    void Promise.resolve(canvas.requestPointerLock()).catch(() => {});
  });
  window.addEventListener('mousedown', (e) => {
    if (e.button === 0 && locked()) mouseFire = true;
    if (e.button === 2) mouseAim = true;
    if (e.button === 2 && !locked()) dragging = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) mouseFire = false;
    if (e.button === 2) {
      mouseAim = false;
      dragging = false;
    }
  });
  window.addEventListener('mousemove', (e) => {
    if (locked() || dragging) {
      s.camYaw += -e.movementX * MOUSE_SENS;
      s.camPitch += e.movementY * MOUSE_SENS;
    }
  });
  document.addEventListener('pointerlockchange', () => {
    if (!locked()) mouseFire = false;
  });
  window.addEventListener('blur', () => {
    held.clear();
    mouseFire = false;
    mouseAim = false;
    dragging = false;
  });

  // ---- Touch: DOM ---------------------------------------------------------------------------------------------------
  const root = document.createElement('div');
  root.id = 'gta-touch';
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none;touch-action:none;z-index:' + Z.prompts + ';';

  const base = document.createElement('div');
  base.style.cssText = 'position:fixed;width:110px;height:110px;margin:-55px 0 0 -55px;border-radius:50%;background:rgba(255,255,255,0.18);border:2px solid rgba(255,255,255,0.4);display:none;pointer-events:none;';
  const knob = document.createElement('div');
  knob.style.cssText = 'position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;background:rgba(255,255,255,0.45);pointer-events:none;';
  base.appendChild(knob);
  root.appendChild(base);

  ensureButtonStyle();
  ensureTouchStyle();
  const cluster = document.createElement('div');
  cluster.className = 'gta-cluster';
  cluster.style.cssText = 'gap:10px;pointer-events:none;';
  root.appendChild(cluster);
  watchClusterTop(cluster);
  // Left-handed flips the stick zone (see pointerdown); the layout is re-read when Options changes it.
  let leftHanded = getTouchLayout() === 'left-handed';
  let minimal = getTouchLayout() === 'minimal';
  window.addEventListener('gta:touch-layout', () => {
    const layout = getTouchLayout();
    leftHanded = layout === 'left-handed';
    minimal = layout === 'minimal';
    if (shownMode) showButtons(shownMode);
  });

  const fireIds = new Set<number>();
  const upIds = new Set<number>();
  const downIds = new Set<number>();
  const boostIds = new Set<number>();
  const gasIds = new Set<number>();
  const brakeIds = new Set<number>();
  // While the pedals show (drive mode), they own the throttle and the stick only steers.
  let pedals = false;

  function button(text: string, size: number, down: (id: number) => void, up: (id: number) => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.className = 'gta-btn' + (size >= 84 ? ' gta-btn--xl' : size >= 56 ? (size >= 58 ? ' gta-btn--lg' : ' gta-btn--md') : '');
    b.style.cssText = 'touch-action:none;display:none;';
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      down(e.pointerId);
    });
    const release = (e: PointerEvent): void => {
      e.stopPropagation();
      up(e.pointerId);
    };
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    return b;
  }

  const row = (): HTMLDivElement => {
    const r = document.createElement('div');
    r.style.cssText = 'display:flex;gap:10px;align-items:flex-end;';
    return r;
  };

  const enterBtn = button('Enter', 64, () => { s.enterExit = true; }, () => {});
  const jumpBtn = button('Jump', 64,
    (id) => {
      if (shownMode === 'fly') upIds.add(id);
      else if (shownMode === 'drive') {
        s.jump = true;
        if (opts.handbrake?.()) upIds.add(id);
      } else {
        s.jump = true;
      }
    },
    (id) => { upIds.delete(id); });
  const downBtn = button('Down', 64, (id) => { downIds.add(id); }, (id) => { downIds.delete(id); });
  // Opens the weapon wheel (weaponWheel.ts) in tap mode.
  const swapBtn = button('Guns', 64, () => { s.switchGun = true; }, () => {});
  swapBtn.setAttribute('aria-label', 'Weapon wheel');
  const reloadBtn = button('Reload', 64, () => { s.reload = true; }, () => {});
  // Radio shares the Swap slot: Swap is hidden while driving or flying, and Radio is only shown then.
  const radioBtn = button('Radio', 64, () => { s.radio = true; }, () => {});
  const bangerBtn = button('🔥', 56, () => { s.banger = true; }, () => {});
  bangerBtn.style.borderColor = '#ff7a33';
  const hornBtn = button('Horn', 58, () => { s.horn = true; }, () => {});
  const boostBtn = button('Boost', 64, (id) => { boostIds.add(id); }, (id) => { boostIds.delete(id); });
  boostBtn.style.borderColor = 'rgba(255, 168, 46, 0.85)';
  // Aim is a toggle (tap to aim, tap to stop), shown on foot only; see applyMode.
  const aimBtn = button('Aim', 64, () => { aimToggle = !aimToggle; paintAim(); }, () => {});
  function paintAim(): void {
    aimBtn.setAttribute('aria-pressed', String(aimToggle));
    aimBtn.classList.toggle('on', aimToggle);
  }
  paintAim();
  const fireBtn = button('Fire', 84, (id) => { fireIds.add(id); }, (id) => { fireIds.delete(id); });
  // Holding Fire and dragging the same thumb still aims (the button captures that pointer, so it feeds the camera too).
  let fireLast: { id: number; x: number; y: number } | null = null;
  fireBtn.addEventListener('pointerdown', (e) => { fireLast = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  fireBtn.addEventListener('pointermove', (e) => {
    if (!fireLast || e.pointerId !== fireLast.id) return;
    s.camYaw += -(e.clientX - fireLast.x) * LOOK_SENS;
    s.camPitch += (e.clientY - fireLast.y) * LOOK_SENS;
    fireLast.x = e.clientX;
    fireLast.y = e.clientY;
  });
  const fireDone = (e: PointerEvent): void => { if (fireLast && e.pointerId === fireLast.id) fireLast = null; };
  fireBtn.addEventListener('pointerup', fireDone);
  fireBtn.addEventListener('pointercancel', fireDone);

  // Pedals (drive mode): Gas drives forward, Brake slows and then reverses, like the stick's up and down did.
  const brakeBtn = button('Brake', 64, (id) => { brakeIds.add(id); }, (id) => { brakeIds.delete(id); });
  brakeBtn.style.borderColor = 'rgba(255, 90, 80, 0.85)';
  const gasBtn = button('Gas', 84, (id) => { gasIds.add(id); }, (id) => { gasIds.delete(id); });
  gasBtn.style.borderColor = 'rgba(110, 220, 120, 0.85)';

  const topRow = row();
  topRow.append(enterBtn, hornBtn, boostBtn, jumpBtn, downBtn);
  const bottomRow = row();
  bottomRow.append(bangerBtn, radioBtn, swapBtn, reloadBtn, aimBtn, fireBtn);
  const pedalRow = row();
  pedalRow.append(brakeBtn, gasBtn);
  const low = document.createElement('div');
  low.className = 'gta-low';
  low.append(bottomRow, pedalRow);
  cluster.append(topRow, low);

  ui.appendChild(root);

  // ---- Touch: mode and label (DOM only on change) -----------------------------------------------------------------
  let shownMode: CameraMode | null = null;
  let enterLabel: string | null = null;

  function applyMode(mode: CameraMode): void {
    shownMode = mode;
    upIds.clear();
    downIds.clear();
    boostIds.clear();
    gasIds.clear();
    brakeIds.clear();
    aimToggle = false;
    paintAim();
    document.body.dataset.mode = mode;
    showButtons(mode);
    window.dispatchEvent(new Event('gta:mode'));
  }

  const byName: Record<ActivityButton, HTMLButtonElement> = {
    enter: enterBtn, jump: jumpBtn, down: downBtn, horn: hornBtn, boost: boostBtn, radio: radioBtn, banger: bangerBtn,
    swap: swapBtn, reload: reloadBtn, aim: aimBtn, fire: fireBtn, gas: gasBtn, brake: brakeBtn,
  };

  /** Which buttons the cluster shows: the mode's set, then the activity mode and the holster take buttons away. */
  function showButtons(mode: CameraMode): void {
    showModeButtons(mode);
    const hiddenByShot = seatShotHidden(mode, seatShot);
    if (hiddenByShot.length > 0) {
      const seatBtns: Record<SeatShotHidden, HTMLButtonElement> = {
        jump: jumpBtn, down: downBtn, horn: hornBtn, boost: boostBtn, radio: radioBtn, banger: bangerBtn, gas: gasBtn, brake: brakeBtn,
      };
      for (const name of hiddenByShot) seatBtns[name].style.display = 'none';
    }
    if (activity) {
      for (const [name, b] of Object.entries(byName) as [ActivityButton, HTMLButtonElement][]) {
        if (name !== 'enter' && !activity.buttons.includes(name)) b.style.display = 'none';
      }
    } else if (holstered) {
      // D30: the gun is put away (home, golf, a stage, a shift, on foot or at the wheel of a work vehicle): no Guns /
      // Reload / Aim / Fire, and no 🔥 banger.
      for (const b of [swapBtn, reloadBtn, aimBtn, fireBtn, bangerBtn]) b.style.display = 'none';
    }
    // setEnterLabel owns the Enter button's display; an activity that does not keep it hides it with a class.
    enterBtn.classList.toggle('gta-btn--off', !!activity && !activity.buttons.includes('enter'));
    // The context button (Decorate, Sleep, Leave) takes the Fire button's size while the gun is away.
    enterBtn.classList.toggle('gta-btn--xl', holstered && !activity && mode === 'foot');
    if (aimToggle && aimBtn.style.display === 'none') { aimToggle = false; paintAim(); }
    if (fireBtn.style.display === 'none') fireIds.clear();
    pedals = gasBtn.style.display !== 'none';
    pedalRow.style.display = pedals ? 'flex' : 'none';
    if (!pedals) {
      gasIds.clear();
      brakeIds.clear();
    }
  }

  /** Which buttons the cluster shows for a mode. The minimal layout drops Reload on foot (guns reload when empty). */
  function showModeButtons(mode: CameraMode): void {
    const hasHandbrake = !!opts.handbrake?.();
    const hasHop = mode === 'drive' && !!opts.hop?.();
    jumpBtn.textContent = mode === 'fly' ? 'Up' : mode === 'drive' ? (hasHandbrake ? 'Handbrake' : 'Hop') : 'Jump';
    jumpBtn.style.fontSize = mode === 'drive' && hasHandbrake ? '11px' : '';
    jumpBtn.style.display = (mode === 'drive' && !hasHandbrake && !hasHop) || mode === 'chute' ? 'none' : '';
    downBtn.style.display = mode === 'fly' ? '' : 'none';
    hornBtn.style.display = mode === 'drive' ? '' : 'none';
    boostBtn.style.display = mode === 'drive' ? '' : 'none';
    swapBtn.style.display = mode === 'foot' || mode === 'chute' ? '' : 'none';
    radioBtn.style.display = mode === 'drive' || mode === 'fly' ? '' : 'none';
    bangerBtn.style.display = mode === 'drive' || mode === 'fly' ? '' : 'none';
    reloadBtn.style.display = (mode === 'foot' && !minimal) || mode === 'drive' || mode === 'chute' ? '' : 'none';
    aimBtn.style.display = mode === 'foot' ? '' : 'none';
    fireBtn.style.display = '';
    gasBtn.style.display = mode === 'drive' ? '' : 'none';
    brakeBtn.style.display = mode === 'drive' ? '' : 'none';
  }
  applyMode('foot');
  ensureActivityCss();
  onTouchActivityChange((t) => {
    activity = t;
    if (t && !t.stick && stick) {
      stick = null;
      stickX = 0;
      stickY = 0;
      base.style.display = 'none';
    }
    if (shownMode) showButtons(shownMode);
  });

  function showTouch(): void {
    if (touchOn) return;
    touchOn = true;
    root.style.display = touchHidden ? 'none' : '';
    clusterTopStale();
  }
  if (window.matchMedia('(pointer: coarse)').matches) showTouch();
  window.addEventListener('touchstart', showTouch, { capture: true, passive: true });
  window.addEventListener('touchmove', (e) => { if (touchOn) e.preventDefault(); }, { passive: false });

  // ---- Touch: stick and camera drag (window-level, tracked by pointer id) -----------------------------------------
  let stick: { id: number; cx: number; cy: number } | null = null;
  let stickX = 0;
  let stickY = 0;
  const looks = new Map<number, { x: number; y: number }>();

  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    showTouch();
    const inStickZone = leftHanded ? e.clientX > window.innerWidth * (1 - LEFT_ZONE) : e.clientX < window.innerWidth * LEFT_ZONE;
    // A second thumb on the stick side (a portrait screen is narrow, the aiming thumb drifts past the middle) looks
    // instead of being dropped, so moving and aiming always work together.
    if (inStickZone && !stick) {
      if (activity && !activity.stick) return;
      stick = { id: e.pointerId, cx: e.clientX, cy: e.clientY };
      base.style.left = `${e.clientX}px`;
      base.style.top = `${e.clientY}px`;
      base.style.display = 'block';
      knob.style.transform = 'translate(0px, 0px)';
    } else {
      looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
  });

  // Move / up / cancel listen in the capture phase: a HUD element that stops propagation must not swallow the lift of
  // the stick thumb, or the stick stays held by a finger that is gone and every new stick touch is ignored.
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') return;
    if (stick && e.pointerId === stick.id) {
      const dx = e.clientX - stick.cx;
      const dy = e.clientY - stick.cy;
      const len = Math.hypot(dx, dy);
      const k = len > STICK_MAX ? STICK_MAX / len : 1;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      stickX = clamp(dx / STICK_MAX);
      stickY = clamp(-dy / STICK_MAX);
    }
    const l = looks.get(e.pointerId);
    if (l) {
      s.camYaw += -(e.clientX - l.x) * LOOK_SENS;
      s.camPitch += (e.clientY - l.y) * LOOK_SENS;
      l.x = e.clientX;
      l.y = e.clientY;
    }
  }, { capture: true });

  const endTouch = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return;
    if (stick && e.pointerId === stick.id) {
      stick = null;
      stickX = 0;
      stickY = 0;
      base.style.display = 'none';
    }
    looks.delete(e.pointerId);
  };
  window.addEventListener('pointerup', endTouch, { capture: true });
  window.addEventListener('pointercancel', endTouch, { capture: true });
  // Safety net: once no finger is on the screen, nothing can still be held.
  const allUp = (e: TouchEvent): void => {
    if (e.touches.length > 0) return;
    if (stick) {
      stick = null;
      stickX = 0;
      stickY = 0;
      base.style.display = 'none';
    }
    looks.clear();
  };
  window.addEventListener('touchend', allUp, { capture: true, passive: true });
  window.addEventListener('touchcancel', allUp, { capture: true, passive: true });

  // ---- Gamepad: the first connected pad adds to keyboard and touch (it wins a stick axis only by being larger). ----------
  const pad = createGamepad();
  let lastRead = performance.now();

  // ---- Public API --------------------------------------------------------------------------------------------------
  return {
    /** `frameDt`: the frame's clamped dt (loop/frameClock.ts), so the stick look is a rate per simulated second, not per hitch. */
    read(frameDt?: number): InputState {
      const now = performance.now();
      const dt = frameDt ?? Math.min(1 / 30, (now - lastRead) / 1000);
      lastRead = now;
      const p = pad.read(shownMode ?? 'foot', dt, document.body.dataset.options === 'open' || document.body.dataset.emotes === 'open' || document.body.dataset.more === 'open');
      if (p?.active) notePad(p.id);
      const big = (a: number, b: number): number => (Math.abs(b) > Math.abs(a) ? b : a);
      // While the More menu is open the arrows / WASD move its focus, not the player.
      const menu = document.body.dataset.more === 'open';
      const kbX = menu ? 0 : (has(...MOVE_KEYS.right) ? 1 : 0) - (has(...MOVE_KEYS.left) ? 1 : 0);
      const kbY = menu ? 0 : (has(...MOVE_KEYS.forward) ? 1 : 0) - (has(...MOVE_KEYS.back) ? 1 : 0);
      const kbLift = (has(KEYS.jump) ? 1 : 0) - (has(...MOVE_KEYS.boost, ...MOVE_KEYS.descend) ? 1 : 0);
      const touchY = pedals ? (gasIds.size > 0 ? 1 : 0) - (brakeIds.size > 0 ? 1 : 0) : stickY;
      const out: InputState = {
        moveX: big(clamp(kbX + stickX), p?.moveX ?? 0),
        moveY: big(clamp(kbY + touchY), p?.moveY ?? 0),
        lift: big(clamp(kbLift + (upIds.size > 0 ? 1 : 0) - (downIds.size > 0 ? 1 : 0)), p?.lift ?? 0),
        jump: s.jump || !!p?.jump,
        // A click on the More menu must never fire, even if the pointer lock has not released yet.
        fire: has(...MOVE_KEYS.fire) || (mouseFire && !menu) || fireIds.size > 0 || !!p?.fire,
        enterExit: s.enterExit || !!p?.enterExit,
        switchGun: s.switchGun || !!p?.switchGun,
        reload: s.reload || !!p?.reload,
        radio: s.radio || !!p?.radio,
        banger: s.banger || !!p?.banger,
        boost: shownMode === 'drive' && !seatShot && (has(...MOVE_KEYS.boost) || boostIds.size > 0 || !!p?.boost),
        horn: s.horn || !!p?.horn,
        aim: mouseAim || aimToggle || !!p?.aim,
        camYaw: s.camYaw + (p?.camYaw ?? 0),
        camPitch: s.camPitch + (p?.camPitch ?? 0),
        pad: !!p?.active,
      };
      s.jump = false;
      s.enterExit = false;
      s.switchGun = false;
      s.reload = false;
      s.radio = false;
      s.banger = false;
      s.horn = false;
      s.camYaw = 0;
      s.camPitch = 0;
      return out;
    },

    setVisible(visible: boolean): void {
      touchHidden = !visible;
      root.style.display = visible && touchOn ? '' : 'none';
      clusterTopStale();
    },

    setMode(mode: CameraMode): void {
      if (mode === shownMode) return;
      applyMode(mode);
    },

    /** Re-read what the touch buttons show (the driving mode changed under a held mode). */
    refresh(): void {
      if (shownMode) applyMode(shownMode);
    },

    setActivity(t: TouchActivity | null): void {
      setTouchActivity('input', t);
    },

    setHolstered(on: boolean): void {
      if (on === holstered) return;
      holstered = on;
      if (on) document.body.dataset.holster = '1';
      else delete document.body.dataset.holster;
      if (shownMode) showButtons(shownMode);
    },

    setSeatShot(on: boolean): void {
      if (on === seatShot) return;
      seatShot = on;
      if (on) document.body.dataset.seatshot = '1';
      else delete document.body.dataset.seatshot;
      if (shownMode) showButtons(shownMode);
    },

    setEnterLabel(label: string | null): void {
      if (label === enterLabel) return;
      enterLabel = label;
      if (label === null) {
        enterBtn.style.display = 'none';
      } else {
        enterBtn.textContent = label;
        enterBtn.style.display = '';
      }
    },
  };
}
