// The radio-call panel: two talking-head gnome portraits, typewriter subtitles, and the call's voice lines.
import * as THREE from 'three';
import { createGnomeModel } from '@lawn/gnome';
import { CAST, castLook, castName, type CastId } from '../cast';
import type { Audio } from '../audio';
import type { InputState } from '../types';
import type { RadioCall } from '../radio/calls';

const STYLE_ID = 'hp-radio-style';
const TYPE_CPS = 45;
/** Invented frequencies shown between the portraits, per cast member. */
const FREQ: Record<CastId, string> = {
  player: '88.40',
  gaffer: '141.80',
  tansy: '96.25',
  sodwell: '37.40',
  trooper: '152.10',
  lookout: '163.55',
};

const CSS = `
.hp-radio{position:absolute;left:0;right:0;top:0;height:50%;max-height:60%;pointer-events:auto;display:flex;flex-direction:column;
  justify-content:space-between;gap:8px;box-sizing:border-box;padding:calc(10px + env(safe-area-inset-top)) calc(12px + env(safe-area-inset-right)) 10px calc(12px + env(safe-area-inset-left));
  background:linear-gradient(rgba(6,18,9,.94),rgba(3,9,5,.96));border-bottom:2px solid #3c8a4c;color:#9fe8a8;
  font-family:ui-monospace,Consolas,'Courier New',monospace;box-shadow:0 0 18px rgba(90,255,130,.2);user-select:none;-webkit-user-select:none;}
.hp-radio::after{content:'';position:absolute;inset:0;pointer-events:none;
  background:repeating-linear-gradient(to bottom,rgba(0,0,0,0) 0,rgba(0,0,0,0) 2px,rgba(0,0,0,.3) 3px,rgba(0,0,0,0) 4px);}
@media (orientation:landscape) and (max-height:500px){
  .hp-radio{top:auto;bottom:0;height:50%;border-bottom:none;border-top:2px solid #3c8a4c;}
}
.hp-radio-row{display:flex;align-items:center;justify-content:space-around;gap:10px;position:relative;z-index:1;}
.hp-frame{display:flex;flex-direction:column;align-items:center;gap:4px;opacity:.45;transition:opacity .2s,filter .2s;}
.hp-frame.hp-lit{opacity:1;}
.hp-portrait{width:96px;height:96px;border:2px solid #3c8a4c;background:#07140a;box-shadow:inset 0 0 12px rgba(0,0,0,.8);
  display:flex;align-items:center;justify-content:center;overflow:hidden;}
.hp-portrait canvas{width:96px;height:96px;display:block;filter:sepia(.5) hue-rotate(50deg) saturate(1.2);}
.hp-frame.hp-lit .hp-portrait{border-color:#8ff7a6;box-shadow:0 0 12px rgba(120,255,150,.55);}
.hp-initials{font-size:28px;font-weight:700;color:#fff;}
.hp-freq{font-size:18px;letter-spacing:.1em;color:#d8ffe0;text-shadow:0 0 8px rgba(120,255,150,.6);position:relative;z-index:1;text-align:center;}
.hp-freq small{display:block;font-size:11px;opacity:.7;letter-spacing:.2em;}
.hp-speaker{font-size:14px;letter-spacing:.08em;position:relative;z-index:1;}
.hp-speaker b{color:#e8ffe0;}
.hp-text{font-size:17px;line-height:1.45;min-height:4.4em;margin:0;position:relative;z-index:1;color:#d8ffe0;text-shadow:0 0 6px rgba(120,255,150,.4);}
.hp-next{position:relative;z-index:1;text-align:right;font-size:16px;height:18px;color:#8ff7a6;}
.hp-hint{visibility:hidden;}
.hp-hint.hp-on{visibility:visible;}
.hp-radio-hint{position:relative;z-index:1;font-size:11px;opacity:.6;text-align:center;}
@media (max-width:480px){
  .hp-portrait,.hp-portrait canvas{width:72px;height:72px;}
  .hp-text{font-size:15px;}
}
`;

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

interface Portrait {
  frame: HTMLDivElement;
  dispose(): void;
}

/** Renders a cast member's gnome head-and-shoulders into a fresh canvas. Falls back to initials without WebGL. */
function makePortrait(id: CastId): Portrait {
  const frame = document.createElement('div');
  frame.className = 'hp-frame';
  const box = document.createElement('div');
  box.className = 'hp-portrait';
  frame.appendChild(box);

  const fallback = (): Portrait => {
    box.style.background = CAST[id].color;
    const initials = document.createElement('div');
    initials.className = 'hp-initials';
    initials.textContent = castName(id).split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();
    box.appendChild(initials);
    return { frame, dispose() {} };
  };

  let renderer: THREE.WebGLRenderer;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 192;
    box.appendChild(canvas);
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    box.replaceChildren();
    return fallback();
  }
  renderer.setPixelRatio(1);
  renderer.setSize(192, 192, false);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(1, 2, 3);
  scene.add(key);

  const model = createGnomeModel(castLook(id));
  scene.add(model.object);
  model.object.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model.object);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  // Frame the head and shoulders: aim at the upper third of the figure.
  const aim = new THREE.Vector3(center.x, bounds.max.y - size.y * 0.22, center.z);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  const dist = Math.max(size.y, 0.5) * 1.3;
  camera.position.set(aim.x, aim.y + size.y * 0.04, aim.z + dist);
  camera.lookAt(aim);

  renderer.render(scene, camera);
  return {
    frame,
    dispose() {
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

export function playRadio(ui: HTMLElement, call: RadioCall, audio: Audio, input: () => InputState): Promise<void> {
  ensureStyle();
  return new Promise<void>((resolve) => {
    const panel = document.createElement('div');
    panel.className = 'hp-radio';
    ui.appendChild(panel);

    // Left = the player, right = the first non-player speaker in the call.
    const other: CastId = (call.lines.find((l) => l.who !== 'player')?.who) ?? 'trooper';
    const left = makePortrait('player');
    const right = makePortrait(other);

    const row = document.createElement('div');
    row.className = 'hp-radio-row';
    const freq = document.createElement('div');
    freq.className = 'hp-freq';
    row.append(left.frame, freq, right.frame);

    const speaker = document.createElement('div');
    speaker.className = 'hp-speaker';
    const text = document.createElement('p');
    text.className = 'hp-text';
    const nextHint = document.createElement('div');
    nextHint.className = 'hp-next';
    const hint = document.createElement('span');
    hint.className = 'hp-hint';
    hint.textContent = '▶';
    nextHint.appendChild(hint);
    const tap = document.createElement('div');
    tap.className = 'hp-radio-hint';
    tap.textContent = 'Tap or Enter to continue';

    panel.append(row, speaker, text, nextHint, tap);

    let raf = 0;
    let finished = false;
    let idx = -1;
    let lineStart = 0;
    let typed = 0;
    let autoAfterMs = 0;
    let tapQueued = false;
    let prevAdvance = false;
    let prevSkip = false;
    let lastHintOn = false;

    const onTap = () => { tapQueued = true; };
    panel.addEventListener('click', onTap);

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      panel.removeEventListener('click', onTap);
      audio.stopVoice();
      left.dispose();
      right.dispose();
      panel.remove();
      resolve();
    };

    const startLine = (i: number, now: number) => {
      idx = i;
      const line = call.lines[i];
      lineStart = now;
      typed = 0;
      const isLeft = line.who === 'player';
      left.frame.classList.toggle('hp-lit', isLeft);
      right.frame.classList.toggle('hp-lit', !isLeft);
      speaker.innerHTML = '';
      const who = document.createElement('b');
      who.textContent = castName(line.who);
      const role = document.createElement('span');
      role.textContent = ` · ${CAST[line.who].role}`;
      speaker.append(who, role);
      freq.innerHTML = `${FREQ[line.who]} MHz<small>${castName(line.who).toUpperCase()}</small>`;
      freq.style.color = CAST[line.who].color;
      text.textContent = '';
      hint.classList.remove('hp-on');
      const voiceSeconds = audio.say(line.text, CAST[line.who].voice, { phone: true });
      autoAfterMs = Math.max(voiceSeconds, 1.5 + line.text.length / 20) * 1000;
    };

    const tick = () => {
      if (finished) return;
      const now = performance.now();
      const s = input();
      const advance = s.advancePressed && !prevAdvance;
      const skip = s.skipPressed && !prevSkip;
      prevAdvance = s.advancePressed;
      prevSkip = s.skipPressed;

      if (skip) return finish();
      if (idx < 0) {
        if (call.lines.length === 0) return finish();
        startLine(0, now);
      }
      const line = call.lines[idx];
      const full = line.text;
      const typingDone = typed >= full.length;
      if (!typingDone) {
        typed = Math.min(full.length, Math.floor(((now - lineStart) / 1000) * TYPE_CPS));
        text.textContent = full.slice(0, typed);
      }
      const done = typed >= full.length;
      const wantsNext = advance || tapQueued;
      tapQueued = false;

      if (wantsNext && !done) {
        typed = full.length;
        text.textContent = full;
      } else if (wantsNext && done) {
        return nextLine(now);
      } else if (now - lineStart >= autoAfterMs) {
        return nextLine(now);
      }

      const hintOn = Math.floor(now / 400) % 2 === 0;
      if (done) {
        hint.classList.toggle('hp-on', hintOn);
        lastHintOn = hintOn;
      } else if (lastHintOn) {
        hint.classList.remove('hp-on');
        lastHintOn = false;
      }
      raf = requestAnimationFrame(tick);
    };

    const nextLine = (now: number) => {
      if (idx + 1 >= call.lines.length) return finish();
      startLine(idx + 1, now);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
  });
}
