// The top bar, balance arc, prompt line, stamina ring and load readout. Owned by U1 (docs/roadmaps/homeward-gnome/E1-areas.md).
import { prefabIconElement } from '@lawn/prefabs';
import { DAY_LEN, FALL, STUMBLE, WOBBLE } from '../config';
import { hodMass, loadRatio } from '../rules/load';
import { staminaMax } from '../rules/stamina';
import type { DayPhase, SpellKind } from '../types';
import type { UiCtx, UiSystem } from './types';

// Local constants (not in config.ts): balance arc geometry and the acorn refresh rate.
const ARC_CX = 90;
const ARC_CY = 52;
const ARC_R = 46;
const ARC_MAX_DEG = 60;      // the arc spans roll -FALL..+FALL over +-60 degrees
const ACORN_EVERY = 0.5;     // seconds between acorn refreshes (2/s)
const RING_R = 27;
const RING_C = 2 * Math.PI * RING_R;

const PHASE_ICON: Record<DayPhase, string> = { dawn: '🌅', day: '☀️', dusk: '🌇', night: '🌙' };
const WEATHER_ICON: Record<SpellKind, string> = { clear: '☀️', overcast: '☁️', drizzle: '🌦️', rain: '🌧️' };

const CSS = `
#hg-hud { position: fixed; inset: 0; pointer-events: none; z-index: 5; font: 600 14px/1.2 system-ui, sans-serif; color: #f5f5ef; }
#hg-hud .hud-chip { display: flex; align-items: center; gap: 4px; height: 44px; padding: 0 8px; flex: none; border-radius: 22px; background: rgba(20, 28, 20, 0.72); box-sizing: border-box; white-space: nowrap; }
#hg-hud #hg-topbar { position: fixed; top: calc(env(safe-area-inset-top, 0px) + 8px); left: calc(env(safe-area-inset-left, 0px) + 8px); right: calc(env(safe-area-inset-right, 0px) + 8px); height: 44px; pointer-events: none; }
#hg-hud .hud-left { position: absolute; left: 0; top: 0; }
#hg-hud .hud-right { display: contents; }
#hg-hud .hud-right .hud-btn { position: fixed; top: calc(env(safe-area-inset-top, 0px) + 8px); }
#hg-hud .hud-right .hud-btn:nth-child(1) { right: calc(env(safe-area-inset-right, 0px) + 108px); }
#hg-hud .hud-right .hud-btn:nth-child(2) { right: calc(env(safe-area-inset-right, 0px) + 58px); }
#hg-hud .hud-right .hud-btn:nth-child(3) { right: calc(env(safe-area-inset-right, 0px) + 8px); }
#hg-hud .hud-left { display: flex; align-items: center; gap: 6px; }
#hg-hud .hud-btn { pointer-events: auto; width: 44px; height: 44px; min-width: 44px; border: 0; border-radius: 22px; background: rgba(20, 28, 20, 0.72); color: #f5f5ef; display: flex; align-items: center; justify-content: center; font-size: 18px; padding: 0; cursor: pointer; }
#hg-hud .hud-btn:active { background: rgba(60, 80, 60, 0.9); }
#hg-hud .hud-sun { width: 28px; height: 18px; flex: none; }
#hg-hud .hud-wind { display: inline-block; width: 14px; text-align: center; transition: transform 0.4s; }
#hg-hud #hg-balance { position: fixed; top: calc(env(safe-area-inset-top, 0px) + 60px); left: 50%; transform: translateX(-50%); width: 180px; height: 56px; transition: opacity 0.3s; }
#hg-hud #hg-balance svg { width: 180px; height: 56px; display: block; }
#hg-hud #hg-stamina { position: fixed; width: 64px; height: 64px; }
#hg-hud #hg-stamina.hud-desk { left: calc(env(safe-area-inset-left, 0px) + 16px); bottom: calc(env(safe-area-inset-bottom, 0px) + 16px); }
#hg-hud #hg-stamina.hud-touch { width: 92px; height: 92px; right: calc(env(safe-area-inset-right, 0px) + 6px); bottom: calc(env(safe-area-inset-bottom, 0px) + 14px); }
#hg-hud #hg-stamina svg { width: 100%; height: 100%; display: block; }
#hg-hud #hg-stamina .hud-num { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-size: 15px; text-shadow: 0 1px 2px #000; }
#hg-hud.hud-touch #hg-stamina .hud-num { display: none; }
#hg-hud #hg-load { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(env(safe-area-inset-bottom, 0px) + 24px); }
#hg-hud.hud-touch #hg-load { bottom: calc(env(safe-area-inset-bottom, 0px) + 150px); }
#hg-hud .hud-amber { color: #fbbf24; }
#hg-hud #hg-prompt { position: fixed; left: 50%; transform: translateX(-50%); bottom: calc(env(safe-area-inset-bottom, 0px) + 62px); display: flex; flex-direction: column; align-items: center; gap: 6px; max-width: calc(100vw - 32px); }
#hg-hud.hud-touch #hg-prompt { bottom: calc(env(safe-area-inset-bottom, 0px) + 186px); }
#hg-hud #hg-prompt .hud-line { display: flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 16px; background: rgba(20, 28, 20, 0.75); }
#hg-hud #hg-prompt kbd { display: inline-block; min-width: 26px; padding: 2px 6px; border-radius: 6px; border: 1px solid #f5f5ef; text-align: center; font: 700 13px/1.2 monospace; }
#hg-hud #hg-prompt .hud-brace { background: rgba(120, 53, 15, 0.85); }
`;

function setText(el: HTMLElement, s: string): void {
  if (el.textContent !== s) el.textContent = s;
}
function setAttr(el: Element, name: string, v: string): void {
  if (el.getAttribute(name) !== v) el.setAttribute(name, v);
}
function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
/** Point on the balance arc at `deg` from vertical (positive = right on screen). */
function arcPoint(deg: number, r: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [ARC_CX + r * Math.sin(a), ARC_CY - r * Math.cos(a)];
}
/** SVG path of the arc band from deg a to deg b (a < b), at radius ARC_R. */
function arcBand(a: number, b: number): string {
  const [x0, y0] = arcPoint(a, ARC_R);
  const [x1, y1] = arcPoint(b, ARC_R);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${ARC_R} ${ARC_R} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
function svgEl(tag: string, attrs: Record<string, string>): SVGElement {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k of Object.keys(attrs)) e.setAttribute(k, attrs[k]);
  return e;
}

export function createHud(u: UiCtx): UiSystem {
  const { sim, panels } = u;

  const style = document.createElement('style');
  style.id = 'hg-hud-style';
  style.textContent = CSS;
  u.root.append(style);

  const el = document.createElement('div');
  el.id = 'hg-hud';
  el.classList.add(u.isTouch ? 'hud-touch' : 'hud-desk');
  u.root.append(el);

  // ---- top bar ----
  const top = document.createElement('div');
  top.id = 'hg-topbar';
  el.append(top);

  const left = document.createElement('div');
  left.className = 'hud-left';
  top.append(left);

  const clock = document.createElement('div');
  clock.id = 'hg-clock';
  clock.className = 'hud-chip';
  left.append(clock);
  const phaseIcon = document.createElement('span');
  const dayText = document.createElement('span');
  const sun = svgEl('svg', { class: 'hud-sun', viewBox: '0 0 34 20' });
  sun.append(
    svgEl('path', { d: 'M2 18 A15 15 0 0 1 32 18', fill: 'none', stroke: '#f5f5ef', 'stroke-opacity': '0.35', 'stroke-width': '1.5' }),
  );
  const sunDot = svgEl('circle', { cx: '2', cy: '18', r: '3', fill: '#fde68a' });
  sun.append(sunDot);
  const weatherIcon = document.createElement('span');
  const windArrow = document.createElement('span');
  windArrow.className = 'hud-wind';
  windArrow.textContent = '↓';
  clock.append(phaseIcon, dayText, sun, weatherIcon, windArrow);

  const acorns = document.createElement('div');
  acorns.id = 'hg-acorns';
  acorns.className = 'hud-chip';
  left.append(acorns);
  let acornTimer = 0;

  const right = document.createElement('div');
  right.className = 'hud-right';
  top.append(right);

  const hodBtn = document.createElement('button');
  hodBtn.className = 'hud-btn';
  hodBtn.id = 'hg-hod-btn';
  hodBtn.type = 'button';
  hodBtn.setAttribute('aria-label', 'Hod');
  hodBtn.append(prefabIconElement('carrier-hod', '🎒', 28));
  hodBtn.addEventListener('click', () => panels.open('pack'));
  const mapBtn = document.createElement('button');
  mapBtn.className = 'hud-btn';
  mapBtn.id = 'hg-map-btn';
  mapBtn.type = 'button';
  mapBtn.setAttribute('aria-label', 'Map');
  mapBtn.textContent = '🗺️';
  mapBtn.addEventListener('click', () => panels.open('map'));
  const pauseBtn = document.createElement('button');
  pauseBtn.className = 'hud-btn';
  pauseBtn.id = 'hg-pause-btn';
  pauseBtn.type = 'button';
  pauseBtn.setAttribute('aria-label', 'Pause');
  pauseBtn.textContent = '⏸';
  pauseBtn.addEventListener('click', () => panels.open('pause'));
  right.append(hodBtn, mapBtn, pauseBtn);

  // ---- balance arc ----
  const balance = document.createElement('div');
  balance.id = 'hg-balance';
  el.append(balance);
  const svg = svgEl('svg', { viewBox: '0 0 180 56' });
  balance.append(svg);
  // Zone bands: green inside WOBBLE, amber to STUMBLE, red to the fall at FALL (both sides).
  const tW = clamp(WOBBLE / FALL, 0, 1) * ARC_MAX_DEG;
  const tS = clamp(STUMBLE / FALL, 0, 1) * ARC_MAX_DEG;
  const bands: [number, number, string][] = [
    [-ARC_MAX_DEG, -tS, '#ef4444'], [-tS, -tW, '#f59e0b'], [-tW, tW, '#22c55e'],
    [tW, tS, '#f59e0b'], [tS, ARC_MAX_DEG, '#ef4444'],
  ];
  for (const [a, b, color] of bands) {
    svg.append(svgEl('path', { d: arcBand(a, b), fill: 'none', stroke: color, 'stroke-width': '5', 'stroke-opacity': '0.8' }));
  }
  // Pitch guide on the right and its dot (pitch > 0 = forward = up on screen).
  svg.append(svgEl('line', { x1: '168', y1: '12', x2: '168', y2: '44', stroke: '#f5f5ef', 'stroke-opacity': '0.35', 'stroke-width': '1.5' }));
  const pitchDot = svgEl('circle', { cx: '168', cy: '28', r: '4', fill: '#f5f5ef' });
  svg.append(pitchDot);
  const needle = svgEl('line', { x1: String(ARC_CX), y1: String(ARC_CY), x2: String(ARC_CX), y2: String(ARC_CY - ARC_R + 6), stroke: '#f5f5ef', 'stroke-width': '3', 'stroke-linecap': 'round' });
  svg.append(needle);
  svg.append(svgEl('circle', { cx: String(ARC_CX), cy: String(ARC_CY), r: '3', fill: '#f5f5ef' }));

  // ---- stamina ring ----
  const stamina = document.createElement('div');
  stamina.id = 'hg-stamina';
  stamina.className = u.isTouch ? 'hud-touch' : 'hud-desk';
  el.append(stamina);
  const ringSvg = svgEl('svg', { viewBox: '0 0 64 64' });
  stamina.append(ringSvg);
  const ringTrack = svgEl('circle', { cx: '32', cy: '32', r: String(RING_R), fill: 'none', stroke: '#4b5563', 'stroke-width': '6', transform: 'rotate(-90 32 32)' });
  const ringCap = svgEl('circle', { cx: '32', cy: '32', r: String(RING_R), fill: 'none', stroke: '#cbd5e1', 'stroke-opacity': '0.45', 'stroke-width': '6', transform: 'rotate(-90 32 32)' });
  const ringArc = svgEl('circle', { cx: '32', cy: '32', r: String(RING_R), fill: 'none', 'stroke-width': '6', 'stroke-linecap': 'round', transform: 'rotate(-90 32 32)' });
  ringSvg.append(ringTrack, ringCap, ringArc);
  const ringNum = document.createElement('div');
  ringNum.className = 'hud-num';
  stamina.append(ringNum);

  // ---- load readout ----
  const load = document.createElement('div');
  load.id = 'hg-load';
  load.className = 'hud-chip';
  el.append(load);
  const loadText = document.createElement('span');
  const overTag = document.createElement('span');
  overTag.className = 'hud-amber';
  load.append(loadText, overTag);

  // ---- prompt ----
  const prompt = document.createElement('div');
  prompt.id = 'hg-prompt';
  el.append(prompt);
  const actionLine = document.createElement('div');
  actionLine.className = 'hud-line';
  const actionKey = document.createElement('kbd');
  const actionLabel = document.createElement('span');
  const braceLine = document.createElement('div');
  braceLine.className = 'hud-line hud-brace';
  prompt.append(braceLine, actionLine);

  let lastAction = '';
  let lastBrace = '';

  function refreshClock(): void {
    const env = sim.env;
    const day = sim.world.day;
    const phase = PHASE_ICON[env.phase];
    setText(phaseIcon, phase);
    setText(dayText, `Day ${day}`);
    const f = clamp(sim.world.clock / DAY_LEN, 0, 1);
    setAttr(sunDot, 'cx', (17 - 15 * Math.cos(Math.PI * f)).toFixed(2));
    setAttr(sunDot, 'cy', (18 - 15 * Math.sin(Math.PI * f)).toFixed(2));
    setText(weatherIcon, WEATHER_ICON[env.spell.kind]);
    const [wx, wz] = env.wind;
    const strength = Math.hypot(wx, wz);
    const heading = Math.atan2(wx, wz);
    windArrow.style.transform = `rotate(${(-heading).toFixed(3)}rad)`;
    windArrow.style.opacity = strength > 0.02 ? '1' : '0.3';
  }

  function refreshStamina(): void {
    const c = sim.carrier;
    const s = clamp(c.stamina / 100, 0, 1);
    const cap = clamp(staminaMax(c) / 100, 0, 1);
    setAttr(ringCap, 'stroke-dasharray', `${(RING_C * cap).toFixed(2)} ${RING_C.toFixed(2)}`);
    setAttr(ringArc, 'stroke-dasharray', `${(RING_C * s).toFixed(2)} ${RING_C.toFixed(2)}`);
    setAttr(ringArc, 'stroke', s > 0.5 ? '#4ade80' : s > 0.25 ? '#f59e0b' : '#ef4444');
    setText(ringNum, String(Math.round(c.stamina)));
  }

  function refreshLoad(): void {
    const c = sim.carrier;
    const kg = hodMass(c.hod, c.oilcloth);
    const r = loadRatio(c.hod, c.oilcloth);
    setText(loadText, `${kg.toFixed(1)} kg · r ${r.toFixed(2)}`);
    setText(overTag, r > 1 ? ' Overloaded' : '');
  }

  function refreshBalance(): void {
    const c = sim.carrier;
    const roll = c.tilt[1];
    const pitch = c.tilt[0];
    const deg = clamp(roll / FALL, -1, 1) * ARC_MAX_DEG;
    const [nx, ny] = arcPoint(deg, ARC_R - 6);
    setAttr(needle, 'x2', nx.toFixed(2));
    setAttr(needle, 'y2', ny.toFixed(2));
    const py = 28 - clamp(pitch / FALL, -1, 1) * 16;
    setAttr(pitchDot, 'cy', py.toFixed(2));
    const steady = c.zone === 'steady';
    const unloaded = hodMass(c.hod, c.oilcloth) === 0;
    balance.style.opacity = steady && unloaded ? '0.35' : '1';
  }

  function refreshPrompt(): void {
    const c = sim.carrier;
    const wobbling = c.zone === 'wobble' || c.zone === 'stumble' || c.zone === 'fall';
    const braced = c.brace || u.touch.brace;
    const brace = wobbling && !braced ? (u.isTouch ? 'Hold Brace' : 'Hold Shift to brace') : '';
    if (brace !== lastBrace) {
      lastBrace = brace;
      setText(braceLine, brace);
      braceLine.style.display = brace ? '' : 'none';
    }
    const p = sim.prompt;
    const label = p ? p.label : '';
    if (label !== lastAction) {
      lastAction = label;
      actionLine.style.display = label ? '' : 'none';
      actionLine.replaceChildren();
      if (label) {
        if (!u.isTouch) {
          setText(actionKey, 'F');
          actionLine.append(actionKey);
        }
        setText(actionLabel, label);
        actionLine.append(actionLabel);
      }
    }
  }

  return {
    update(dt: number) {
      refreshClock();
      refreshStamina();
      refreshLoad();
      refreshBalance();
      refreshPrompt();
      acornTimer -= dt;
      if (acornTimer <= 0) {
        acornTimer = ACORN_EVERY;
        setText(acorns, `🌰 ${u.actions.acorns()}`);
      }
    },
  };
}
