// Touch controls: floating stick, lean pads, brace, interact, build button, camera drag and pinch.
// Spec: docs/roadmaps/homeward-gnome/E1-areas.md (U2). Layout: contracts §10 and README "Phone (touch)".
import type { UiCtx, UiSystem } from './types';

const RING_R = 60;          // stick ring radius in px; move = offset / RING_R
const HURRY_HOLD = 0.4;     // seconds past 80 % of the ring before hurry
const LONG_PRESS = 0.5;     // seconds on Interact before it becomes set down
const CAM_ZOOM_PER_PX = 0.01;
const TILT_DIV = 25;        // deviceorientation gamma / 25 -> lean

const CSS = `
#hg-touch { position: absolute; inset: 0; pointer-events: none; display: none; }
#hg-touch .hg-tz { position: absolute; pointer-events: auto; touch-action: none; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
#hg-cam-zone { left: 50%; right: 0; top: calc(env(safe-area-inset-top, 0px) + 60px); bottom: 0; }
#hg-stick-zone { left: 0; width: 45%; top: calc(env(safe-area-inset-top, 0px) + 60px); bottom: 0; }
#hg-stick-ring { position: absolute; width: 120px; height: 120px; box-sizing: border-box; border-radius: 50%; border: 3px solid rgba(255, 255, 255, 0.7); background: rgba(20, 30, 15, 0.22); display: none; pointer-events: none; }
#hg-stick-ring.hg-glow { border-color: #ffd54a; box-shadow: 0 0 14px 4px rgba(255, 213, 74, 0.7); }
#hg-stick-knob { position: absolute; left: 38px; top: 38px; width: 44px; height: 44px; border-radius: 50%; background: rgba(255, 255, 255, 0.8); }
#hg-touch .hg-btn { position: absolute; pointer-events: auto; touch-action: none; box-sizing: border-box; border-radius: 50%; border: 2px solid rgba(255, 255, 255, 0.8); background: rgba(30, 40, 20, 0.55); color: #fff; font: 600 13px/1.1 system-ui, sans-serif; display: flex; align-items: center; justify-content: center; text-align: center; -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
#hg-touch .hg-btn.hg-down { background: rgba(255, 255, 255, 0.35); }
#hg-lean-l, #hg-lean-r { width: 64px; height: 64px; border-radius: 16px; font-size: 22px; }
#hg-lean-l { left: calc(env(safe-area-inset-left, 0px) + 8px); bottom: calc(env(safe-area-inset-bottom, 0px) + 250px); }
#hg-lean-r { right: calc(env(safe-area-inset-right, 0px) + 8px); bottom: calc(env(safe-area-inset-bottom, 0px) + 250px); }
#hg-brace { width: 56px; height: 56px; right: calc(env(safe-area-inset-right, 0px) + 24px); bottom: calc(env(safe-area-inset-bottom, 0px) + 108px); }
#hg-build-btn { width: 56px; height: 56px; font-size: 24px; right: calc(env(safe-area-inset-right, 0px) + 24px); bottom: calc(env(safe-area-inset-bottom, 0px) + 176px); }
#hg-interact { width: 72px; height: 72px; right: calc(env(safe-area-inset-right, 0px) + 16px); bottom: calc(env(safe-area-inset-bottom, 0px) + 24px); font-size: 12px; }
#hg-interact.hg-idle { opacity: 0.45; }
@media (orientation: landscape) {
  #hg-lean-l { left: 34%; bottom: calc(env(safe-area-inset-bottom, 0px) + 16px); }
  #hg-lean-r { right: calc(env(safe-area-inset-right, 0px) + 120px); bottom: calc(env(safe-area-inset-bottom, 0px) + 16px); }
}
`;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function mk(parent: HTMLElement, id: string, cls: string, html = ''): HTMLElement {
  const e = document.createElement('div');
  e.id = id;
  e.className = cls;
  e.innerHTML = html;
  parent.appendChild(e);
  return e;
}

// A hold button: down while any pointer is on it.
function hold(el: HTMLElement, set: (down: boolean) => void): void {
  const ids = new Set<number>();
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ids.add(e.pointerId);
    el.setPointerCapture(e.pointerId);
    set(true);
  });
  const up = (e: PointerEvent) => { if (ids.delete(e.pointerId)) set(ids.size > 0); };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}

export function createTouch(u: UiCtx): UiSystem {
  let active = u.isTouch;

  const style = document.createElement('style');
  style.textContent = CSS;
  u.root.appendChild(style);

  const box = mk(u.root, 'hg-touch', '');

  // Camera drag and pinch: the right half, below the top bar. Buttons are later siblings, so they sit on top.
  const camZone = mk(box, 'hg-cam-zone', 'hg-tz');
  const stickZone = mk(box, 'hg-stick-zone', 'hg-tz');
  const ring = mk(stickZone, 'hg-stick-ring', '', '<div id="hg-stick-knob"></div>');
  const knob = ring.firstElementChild as HTMLElement;
  const leanL = mk(box, 'hg-lean-l', 'hg-btn', '&#9664;');
  const leanR = mk(box, 'hg-lean-r', 'hg-btn', '&#9654;');
  const brace = mk(box, 'hg-brace', 'hg-btn', 'Brace');
  const iBtn = mk(box, 'hg-interact', 'hg-btn');
  const iLabel = document.createElement('span');
  iBtn.appendChild(iLabel);
  const buildBtn = mk(box, 'hg-build-btn', 'hg-btn', '&#128296;');

  // Stick state (screen space move, length 0..1).
  let stickId: number | null = null;
  let sx = 0;
  let sy = 0;
  let mx = 0;
  let my = 0;
  let hurryT = 0;
  let hurryOn = false;

  const moveKnob = (dx: number, dy: number) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };

  stickZone.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    e.preventDefault();
    stickId = e.pointerId;
    stickZone.setPointerCapture(e.pointerId);
    const r = stickZone.getBoundingClientRect();
    sx = e.clientX - r.left;
    sy = e.clientY - r.top;
    ring.style.left = `${sx - RING_R}px`;
    ring.style.top = `${sy - RING_R}px`;
    ring.style.display = 'block';
    moveKnob(0, 0);
  });
  stickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stickId) return;
    const r = stickZone.getBoundingClientRect();
    let dx = e.clientX - r.left - sx;
    let dy = e.clientY - r.top - sy;
    const len = Math.hypot(dx, dy);
    if (len > RING_R) { dx *= RING_R / len; dy *= RING_R / len; }
    moveKnob(dx, dy);
    mx = dx / RING_R;
    my = -dy / RING_R;
  });
  const stickEnd = (e: PointerEvent) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    mx = 0;
    my = 0;
    hurryT = 0;
    hurryOn = false;
    ring.style.display = 'none';
    ring.classList.remove('hg-glow');
  };
  stickZone.addEventListener('pointerup', stickEnd);
  stickZone.addEventListener('pointercancel', stickEnd);
  stickZone.addEventListener('pointerleave', stickEnd);

  // Lean pads and brace.
  let leanLHeld = false;
  let leanRHeld = false;
  let braceHeld = false;
  hold(leanL, (d) => { leanLHeld = d; });
  hold(leanR, (d) => { leanRHeld = d; });
  hold(brace, (d) => { braceHeld = d; });

  // Interact: tap -> interact, long press -> set down.
  let iId: number | null = null;
  let iT = 0;
  let iLong = false;
  let lastLabel = '';
  iBtn.addEventListener('pointerdown', (e) => {
    if (iId !== null) return;
    e.preventDefault();
    iId = e.pointerId;
    iBtn.setPointerCapture(e.pointerId);
    iT = 0;
    iLong = false;
    iBtn.classList.add('hg-down');
  });
  const iEnd = (e: PointerEvent, tap: boolean) => {
    if (e.pointerId !== iId) return;
    if (tap && !iLong) u.touch.interact += 1;
    iId = null;
    iBtn.classList.remove('hg-down');
  };
  iBtn.addEventListener('pointerup', (e) => iEnd(e, true));
  iBtn.addEventListener('pointercancel', (e) => iEnd(e, false));
  iBtn.addEventListener('pointerleave', (e) => iEnd(e, false));

  // Build button: opens the build sheet (U5).
  buildBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    u.buildUi.open += 1;
  });

  // Camera: one pointer drags, two pinch.
  const camPts = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  const pinchDist = (): number => {
    const [a, b] = [...camPts.values()];
    return Math.hypot(b.x - a.x, b.y - a.y);
  };
  camZone.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    camZone.setPointerCapture(e.pointerId);
    camPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (camPts.size === 2) pinch = pinchDist();
  });
  camZone.addEventListener('pointermove', (e) => {
    const p = camPts.get(e.pointerId);
    if (!p) return;
    const px = p.x;
    const py = p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (camPts.size === 1) {
      u.cam.dx += p.x - px;
      u.cam.dy += p.y - py;
    } else if (camPts.size === 2) {
      const d = pinchDist();
      u.cam.zoom += (d - pinch) * CAM_ZOOM_PER_PX;
      pinch = d;
    }
  });
  const camEnd = (e: PointerEvent) => {
    if (camPts.delete(e.pointerId) && camPts.size === 2) pinch = pinchDist();
  };
  camZone.addEventListener('pointerup', camEnd);
  camZone.addEventListener('pointercancel', camEnd);
  camZone.addEventListener('pointerleave', camEnd);

  // Tilt lean (settings.tiltLean): gamma from deviceorientation.
  let gamma: number | null = null;
  let tiltAsked = false;
  window.addEventListener('deviceorientation', (e) => { gamma = e.gamma; });

  // First touch on a desktop-looking page turns the controls on; iOS needs motion permission from a gesture.
  window.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || active) return;
    active = true;
    if (u.settings.tiltLean && !tiltAsked) {
      tiltAsked = true;
      const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined;
      if (D?.requestPermission) void D.requestPermission().catch(() => {});
    }
  }, { capture: true });

  return {
    update(dt: number) {
      // Panels (pack, map, build sheet, dialogue...) cover the bottom of the screen: hide the controls while one is open.
      const show = active && u.panels.current() === null;
      box.style.display = show ? 'block' : 'none';

      // Hurry: stick pushed past 80 % for 0.4 s.
      const len = Math.hypot(mx, my);
      if (stickId !== null && len >= 0.8) {
        hurryT += dt;
        if (hurryT >= HURRY_HOLD) hurryOn = true;
      } else {
        hurryT = 0;
        hurryOn = false;
      }
      ring.classList.toggle('hg-glow', hurryOn);

      // Set down: a held Interact past 0.5 s.
      if (iId !== null && !iLong) {
        iT += dt;
        if (iT >= LONG_PRESS) {
          iLong = true;
          u.touch.setDown += 1;
        }
      }

      // Lean: pads first, then tilt.
      let lean = (leanRHeld ? 1 : 0) - (leanLHeld ? 1 : 0);
      if (lean === 0 && u.settings.tiltLean && gamma !== null) lean = clamp(gamma / TILT_DIV, -1, 1);

      // Interact names the action; dimmed when nothing is in reach.
      const label = u.sim.prompt?.label ?? null;
      const text = label ?? 'Interact';
      if (text !== lastLabel) {
        iLabel.textContent = text;
        lastLabel = text;
      }
      iBtn.classList.toggle('hg-idle', label === null);

      // Brace and Build are hidden while the build sheet is open.
      const building = u.sim.build.open;
      brace.style.display = building ? 'none' : '';
      buildBtn.style.display = building ? 'none' : '';

      u.touch.active = show;
      u.touch.move = show ? [mx, my] : [0, 0];
      u.touch.lean = show ? lean : 0;
      u.touch.brace = show && !building && braceHeld;
      u.touch.hurry = show && hurryOn;
    },
  };
}
