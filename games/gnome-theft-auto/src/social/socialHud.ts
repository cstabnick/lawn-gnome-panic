// Social: the lock-on marker and the Compliment / Taunt prompt and buttons. GTA-style ped-interaction prompt: a marker over the
// locked townsgnome's hat, a key prompt on desktop, and two on-screen buttons that work by touch and by mouse (keys 2 / 3 too).
import { KEYS, isTyping, keyLabel } from '../engine/keys';
import type { SocialAction } from './types';

export interface SocialMarker {
  /** Screen position, CSS px, of the point just above the target's hat. */
  x: number; y: number;
  name: string;
  /** The target is hostile: the marker turns red and the prompt reads "Hostile!". */
  hostile: boolean;
  /** The point is in front of the camera and on screen. */
  onScreen: boolean;
}

export interface SocialHud {
  /** Every frame: the locked target's marker, or null to hide the marker, prompt and buttons. */
  show(m: SocialMarker | null): void;
  /** The action pressed since the last call (keys 2 / 3 or the on-screen buttons), or null. Clears it. */
  take(): SocialAction | null;
  /** Hide everything (cutscene, menu). The next show() call brings it back. */
  hide(): void;
}

const NORMAL = '#ffd23f';
const HOSTILE = '#ff4a3d';
const STYLE_ID = 'gta-social-style';

/** Button column placement: below the minimap on portrait phones, higher on landscape phones so it clears the touch cluster. */
function ensureSocialStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
#gta-social .gta-social-btns{position:fixed;right:calc(env(safe-area-inset-right) + 12px);top:38%;display:flex;flex-direction:column;gap:10px;pointer-events:auto;}
@media (max-height:500px){#gta-social .gta-social-btns{top:22%;}}
#gta-social .gta-social-btn{min-height:48px;min-width:120px;box-sizing:border-box;padding:6px 14px;font:700 14px system-ui,sans-serif;color:#fff;background:rgba(14,16,22,0.82);border:2px solid;border-radius:12px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;}
#gta-social .gta-social-btn:active{background:rgba(14,16,22,0.95);}
#gta-social .gta-social-key{font-size:11px;font-weight:400;opacity:0.7;}`;
  document.head.appendChild(s);
}

function isFinePointer(): boolean {
  try {
    return typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches;
  } catch {
    return false;
  }
}

export function createSocialHud(ui: HTMLElement): SocialHud {
  ensureSocialStyle();
  const desktop = isFinePointer();

  const root = document.createElement('div');
  root.id = 'gta-social';
  root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:21;';

  // ---- Marker: a name pill over a downward triangle, anchored at (x, y) ----------------------------------------------
  const marker = document.createElement('div');
  marker.style.cssText = 'position:absolute;left:0;top:0;transform:translate(-50%,-100%);display:none;pointer-events:none;text-align:center;';
  const label = document.createElement('div');
  label.style.cssText =
    'font:700 13px system-ui,sans-serif;color:#fff;background:rgba(14,16,22,0.8);padding:3px 9px;border-radius:7px;' +
    'white-space:nowrap;border:2px solid ' + NORMAL + ';';
  const tri = document.createElement('div');
  tri.style.cssText =
    'width:0;height:0;margin:0 auto;border-left:8px solid transparent;border-right:8px solid transparent;border-top:9px solid ' + NORMAL + ';';
  marker.append(label, tri);

  // ---- Prompt: "2 Compliment · 3 Taunt" on desktop, bottom centre ------------------------------------------------------
  const prompt = document.createElement('div');
  prompt.style.cssText =
    'position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 24px);transform:translateX(-50%);display:none;' +
    'font:700 14px system-ui,sans-serif;color:#fff;background:rgba(14,16,22,0.82);padding:6px 14px;border-radius:10px;white-space:nowrap;';
  if (desktop) prompt.textContent = `${keyLabel(KEYS.compliment)} Compliment · ${keyLabel(KEYS.taunt)} Taunt`;

  // ---- Buttons ---------------------------------------------------------------------------------------------------------
  let pending: SocialAction | null = null;
  const btns = document.createElement('div');
  btns.className = 'gta-social-btns';
  btns.style.display = 'none';

  const makeButton = (action: SocialAction, text: string, border: string, key: string, aria: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gta-social-btn';
    b.style.borderColor = border;
    b.setAttribute('aria-label', aria);
    b.append(text);
    if (desktop) {
      const k = document.createElement('span');
      k.className = 'gta-social-key';
      k.textContent = ` (${key})`;
      b.append(k);
    }
    b.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      pending = action;
    });
    return b;
  };
  btns.append(
    makeButton('compliment', '😊 Compliment', '#5fd37a', keyLabel(KEYS.compliment), 'Compliment the townsgnome'),
    makeButton('taunt', '😜 Taunt', '#ff7a33', keyLabel(KEYS.taunt), 'Taunt the townsgnome'),
  );

  root.append(marker, prompt, btns);
  ui.appendChild(root);

  // ---- Keyboard: 2 and 3 while a marker is shown ----------------------------------------------------------------------
  let shown = false;
  window.addEventListener('keydown', (e) => {
    if (e.repeat || isTyping(e) || !shown) return;
    if (e.code === KEYS.compliment) pending = 'compliment';
    else if (e.code === KEYS.taunt) pending = 'taunt';
  });

  // ---- Gamepad: L3 compliments, R3 taunts (standard mapping buttons 10 / 11), edge-triggered while a marker is shown ---
  let padPrev = [false, false];
  function pollPad(): void {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let l3 = false;
    let r3 = false;
    for (const p of pads) {
      if (!p || p.mapping !== 'standard') continue;
      l3 ||= !!p.buttons[10]?.pressed;
      r3 ||= !!p.buttons[11]?.pressed;
    }
    if (shown && l3 && !padPrev[0]) pending = 'compliment';
    if (shown && r3 && !padPrev[1]) pending = 'taunt';
    padPrev = [l3, r3];
  }

  // Only write the DOM when a value changes.
  let visMarker = false;
  let visPrompt = false;
  let visBtns = false;
  let lastName = '';
  let lastHostile: boolean | null = null;

  return {
    show(m) {
      shown = m !== null;
      pollPad();
      const wantBtns = m !== null;
      if (wantBtns !== visBtns) {
        visBtns = wantBtns;
        btns.style.display = wantBtns ? '' : 'none';
      }
      const wantPrompt = desktop && m !== null;
      if (wantPrompt !== visPrompt) {
        visPrompt = wantPrompt;
        prompt.style.display = wantPrompt ? '' : 'none';
      }
      if (m === null) {
        if (visMarker) {
          visMarker = false;
          marker.style.display = 'none';
        }
        return;
      }
      const wantMarker = m.onScreen;
      if (wantMarker !== visMarker) {
        visMarker = wantMarker;
        marker.style.display = wantMarker ? '' : 'none';
      }
      if (!wantMarker) return;

      marker.style.left = `${Math.round(m.x)}px`;
      marker.style.top = `${Math.round(m.y)}px`;

      if (m.hostile !== lastHostile || m.name !== lastName) {
        lastHostile = m.hostile;
        lastName = m.name;
        const colour = m.hostile ? HOSTILE : NORMAL;
        label.textContent = m.hostile ? `${m.name} — Hostile!` : m.name;
        label.style.borderColor = colour;
        tri.style.borderTopColor = colour;
      }
    },
    take() {
      const a = pending;
      pending = null;
      return a;
    },
    hide() {
      shown = false;
      pending = null;
      visMarker = false;
      visBtns = false;
      visPrompt = false;
      marker.style.display = 'none';
      btns.style.display = 'none';
      prompt.style.display = 'none';
    },
  };
}
