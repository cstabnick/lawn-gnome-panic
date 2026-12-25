// Pause, settings and the end card. The pause panel (Resume, Settings, Controls, Save, Restart) and the end card
// after D5 (opened once, when the carrier rests at the Pothouse with the job done). Owned by U9.
import { applyVolumes } from '../audio/context';
import { JOBS, TRUST } from '../config';
import { saveSettings } from '../settings';
import { JOB_IDS, type Grade, type SettlementId } from '../types';
import { SETTLEMENTS } from '../world/locations';
import type { PanelId, UiCtx, UiSystem } from './types';

// Settlements listed on the end card (the Pothouse is home).
const SETTLE_ORDER: SettlementId[] = ['sodbrush', 'spillford', 'cobblestair'];
const GRADE_WORD: Record<Grade, string> = { hatOff: 'Hat off', manyThanks: 'Many thanks', thanks: 'Thanks' };

const STYLE = `
#hg-pause, #hg-end { position: absolute; inset: 0; display: none; align-items: center; justify-content: center;
  background: rgba(12, 18, 10, 0.55); pointer-events: auto; box-sizing: border-box;
  padding: calc(env(safe-area-inset-top) + 8px) calc(env(safe-area-inset-right) + 8px)
    calc(env(safe-area-inset-bottom) + 8px) calc(env(safe-area-inset-left) + 8px); }
#hg-pause.open, #hg-end.open { display: flex; }
#hg-pause .pz-card, #hg-end .pz-card { width: min(92vw, 420px); max-height: 100%; overflow-y: auto; box-sizing: border-box;
  background: #f4efdf; color: #26301c; border-radius: 14px; padding: 16px; font: 15px/1.35 system-ui, sans-serif;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.35); }
#hg-pause .pz-title, #hg-end .pz-title { margin: 0 0 8px; font-size: 22px; }
#hg-pause .pz-sub, #hg-end .pz-sub { margin: 0 0 12px; color: #4d5a3e; }
#hg-pause .pz-h, #hg-end .pz-h { margin: 14px 0 6px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #5b6a48; }
#hg-pause .pz-btn, #hg-end .pz-btn { display: block; width: 100%; min-height: 56px; margin: 0 0 8px; padding: 0 12px;
  border: 2px solid #6b7a52; border-radius: 10px; background: #fffdf5; color: #26301c; font: inherit; font-weight: 600;
  text-align: left; cursor: pointer; touch-action: manipulation; box-sizing: border-box; }
#hg-pause .pz-btn.pz-primary, #hg-end .pz-btn.pz-primary { background: #5f8a3c; border-color: #4a6e2d; color: #fff; text-align: center; }
#hg-pause .pz-btn.pz-danger { border-color: #9a4a2e; color: #8a3b22; }
#hg-pause .pz-btn.pz-small { min-height: 44px; width: auto; display: inline-block; text-align: center; margin-right: 6px; }
#hg-pause .pz-btn.pz-on { background: #cfe3b5; border-color: #3f6b22; }
#hg-pause .pz-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 52px;
  margin-bottom: 6px; }
#hg-pause .pz-row .pz-label { flex: 1 1 auto; }
#hg-pause .pz-slide { display: flex; align-items: center; gap: 6px; flex: 0 0 190px; }
#hg-pause .pz-slide input[type=range] { flex: 1 1 auto; min-width: 0; height: 44px; margin: 0; }
#hg-pause .pz-val { width: 30px; text-align: right; font-variant-numeric: tabular-nums; }
#hg-pause .pz-note, #hg-end .pz-note { margin: 4px 0 8px; color: #4d5a3e; }
#hg-pause .pz-keys { display: grid; grid-template-columns: 1fr 2fr; gap: 4px 10px; margin: 0 0 8px; }
#hg-pause .pz-keys dt { font-weight: 700; }
#hg-pause .pz-keys dd { margin: 0; }
#hg-end .pz-list { list-style: none; margin: 0; padding: 0; }
#hg-end .pz-list li { display: flex; justify-content: space-between; align-items: center; min-height: 40px;
  border-bottom: 1px solid #d8d2bd; }
#hg-end .pz-list li > span:not(.pz-light):not(:last-child) { flex: 1 1 auto; }
#hg-end .pz-light { display: inline-block; width: 14px; height: 14px; border-radius: 50%; margin-right: 8px;
  border: 2px solid #6b7a52; background: transparent; vertical-align: middle; }
#hg-end .pz-light.on { background: #f3c64a; border-color: #b8860b; }
#hg-end .pz-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
#hg-end .pz-tile { background: #fffdf5; border: 1px solid #d8d2bd; border-radius: 10px; padding: 8px; text-align: center; }
#hg-end .pz-tile b { display: block; font-size: 22px; }
`;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function button(label: string, onTap: () => void, cls = ''): HTMLButtonElement {
  const b = el('button', `pz-btn ${cls}`.trim(), label);
  b.type = 'button';
  b.addEventListener('click', onTap);
  return b;
}

function row(label: string, control: HTMLElement): HTMLElement {
  const r = el('div', 'pz-row');
  r.append(el('span', 'pz-label', label), control);
  return r;
}

function slider(min: number, max: number, step: number, value: number, fmt: (v: number) => string,
  onInput: (v: number) => void): HTMLElement {
  const wrap = el('div', 'pz-slide');
  const input = el('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  const out = el('span', 'pz-val', fmt(value));
  input.addEventListener('input', () => {
    const v = Number(input.value);
    out.textContent = fmt(v);
    onInput(v);
  });
  wrap.append(input, out);
  return wrap;
}

const KEYS_DESKTOP: [string, string][] = [
  ['Move', 'WASD or arrows'], ['Lean', 'Q / E (hold)'], ['Brace', 'Shift (hold)'], ['Hurry', 'Space, or double-tap W'],
  ['Interact', 'F'], ['Set down / pick up', 'G'], ['Eat a seed cake', 'C'], ['Pack (Hod)', 'Tab'],
  ['Build', 'B; mouse aims, left click places, R rotates, Esc cancels'], ['Map', 'M'], ['Pause', 'Esc or P'],
  ['Camera', 'Right-drag, wheel zooms'],
];
const KEYS_PAD: [string, string][] = [
  ['Move', 'Left stick'], ['Lean', 'LT / RT (hold)'], ['Brace', 'LB (hold)'], ['Hurry', 'Left stick click'],
  ['Interact', 'A'], ['Set down / pick up', 'X'], ['Eat a seed cake', 'D-pad down'], ['Pack (Hod)', 'View'],
  ['Build', 'Y opens; right stick aims; A places; B cancels'], ['Map', 'D-pad up'], ['Pause', 'Menu'],
  ['Camera', 'Right stick'],
];
const KEYS_TOUCH: [string, string][] = [
  ['Walk', 'Drag on the left side of the screen'], ['Lean', 'Pads at the sides'], ['Interact, Brace, Build',
    'Buttons at the bottom right'], ['Hod and Map', 'Top bar'], ['Camera', 'Drag the right side of the screen'],
  ['Pause', 'Top bar'],
];

function keyList(title: string, rows: [string, string][]): HTMLElement[] {
  const dl = el('dl', 'pz-keys');
  for (const [k, v] of rows) dl.append(el('dt', '', k), el('dd', '', v));
  return [el('h3', 'pz-h', title), dl];
}

export function createPause(u: UiCtx): UiSystem {
  const style = el('style');
  style.id = 'hg-pause-style';
  style.textContent = STYLE;
  const pause = el('div');
  pause.id = 'hg-pause';
  const pauseCard = el('div', 'pz-card');
  pause.append(pauseCard);
  const end = el('div');
  end.id = 'hg-end';
  const endCard = el('div', 'pz-card');
  end.append(endCard);
  u.root.append(style, pause, end);

  let view: 'menu' | 'settings' | 'controls' = 'menu';
  let confirmRestart = false;
  let note = '';
  let shown: PanelId | null = null;

  function commit(): void {
    saveSettings(u.settings);
    applyVolumes(u.settings);
  }

  function renderPause(): void {
    const s = u.settings;
    const back = (): HTMLElement => button('Back', () => { view = 'menu'; renderPause(); });
    const nodes: HTMLElement[] = [];
    if (view === 'menu') {
      nodes.push(el('h2', 'pz-title', 'Paused'));
      nodes.push(button('Resume', () => u.panels.close(), 'pz-primary'));
      nodes.push(button('Settings', () => { view = 'settings'; renderPause(); }));
      nodes.push(button('Controls', () => { view = 'controls'; renderPause(); }));
      nodes.push(button('Save now', () => {
        u.actions.save();
        note = 'Saved.';
        renderPause();
      }));
      if (note) nodes.push(el('p', 'pz-note', note));
      if (!confirmRestart) {
        nodes.push(button('Restart from scratch', () => { confirmRestart = true; renderPause(); }, 'pz-danger'));
      } else {
        nodes.push(el('p', 'pz-note', 'This wipes the save and starts again from Day 1.'));
        nodes.push(button('Yes, wipe and restart', () => u.actions.resetSave(), 'pz-danger'));
        nodes.push(button('Cancel', () => { confirmRestart = false; renderPause(); }));
      }
    } else if (view === 'settings') {
      nodes.push(el('h2', 'pz-title', 'Settings'));
      nodes.push(row('Tilt lean', button(s.tiltLean ? 'On' : 'Off', () => {
        s.tiltLean = !s.tiltLean;
        commit();
        renderPause();
      }, `pz-small ${s.tiltLean ? 'pz-on' : ''}`)));
      const grass = el('div');
      const grassNames = ['Low', 'Mid', 'High'];
      grassNames.forEach((name, i) => {
        grass.append(button(name, () => {
          s.grass = i as 0 | 1 | 2;
          commit();
          renderPause();
        }, `pz-small ${s.grass === i ? 'pz-on' : ''}`));
      });
      nodes.push(row('Grass density', grass));
      nodes.push(row('Camera sensitivity', slider(0.5, 2, 0.1, s.camSens, (v) => v.toFixed(1), (v) => {
        s.camSens = v;
        commit();
      })));
      nodes.push(row('Music', slider(0, 1, 0.05, s.music, (v) => `${Math.round(v * 100)}`, (v) => {
        s.music = v;
        commit();
      })));
      nodes.push(row('Sounds', slider(0, 1, 0.05, s.sfx, (v) => `${Math.round(v * 100)}`, (v) => {
        s.sfx = v;
        commit();
      })));
      nodes.push(back());
    } else {
      nodes.push(el('h2', 'pz-title', 'Controls'));
      nodes.push(...keyList('Keyboard', KEYS_DESKTOP));
      nodes.push(...keyList('Gamepad', KEYS_PAD));
      nodes.push(...keyList('Touch', KEYS_TOUCH));
      nodes.push(back());
    }
    pauseCard.replaceChildren(...nodes);
  }

  function renderEnd(): void {
    const w = u.sim.world;
    const nodes: HTMLElement[] = [];
    nodes.push(el('h2', 'pz-title', 'Weather for the Post'));
    nodes.push(el('p', 'pz-sub', `Day ${w.day}. The three settlements, the pieces you built, and the tips you got.`));
    nodes.push(el('h3', 'pz-h', 'Settlements'));
    const list = el('ul', 'pz-list');
    for (const id of SETTLE_ORDER) {
      const lit = (w.trust[id] ?? 0) >= TRUST.lit;
      const li = el('li');
      li.append(el('span', `pz-light${lit ? ' on' : ''}`), el('span', '', SETTLEMENTS[id].name),
        el('span', '', lit ? 'Lit' : 'Not yet'));
      list.append(li);
    }
    nodes.push(list);
    nodes.push(el('h3', 'pz-h', 'Stats'));
    const tiles = el('div', 'pz-tiles');
    for (const [label, n] of [['Pieces built', w.stats.built], ['Hat-tips', w.stats.tipsGot],
      ['Acorns', w.stats.acorns]] as [string, number][]) {
      const t = el('div', 'pz-tile');
      t.append(el('b', '', String(n)), el('span', '', label));
      tiles.append(t);
    }
    nodes.push(tiles);
    nodes.push(el('h3', 'pz-h', 'Deliveries'));
    const jobs = el('ul', 'pz-list');
    for (const id of JOB_IDS) {
      const g = w.jobs.done[id];
      const li = el('li');
      li.append(el('span', '', JOBS[id].title), el('span', '', g ? GRADE_WORD[g] : 'Not done'));
      jobs.append(li);
    }
    nodes.push(jobs);
    nodes.push(button('Keep walking', () => u.panels.close(), 'pz-primary'));
    endCard.replaceChildren(...nodes);
  }

  u.bus.on('rested', () => {
    const w = u.sim.world;
    if (!w.jobs.done.d5 || w.story.endShown) return;
    w.story.endShown = 1;
    u.panels.open('end');
  });

  return {
    update() {
      const cur = u.panels.current();
      if (cur === shown) return;
      shown = cur;
      pause.classList.toggle('open', cur === 'pause');
      end.classList.toggle('open', cur === 'end');
      if (cur === 'pause') {
        view = 'menu';
        confirmRestart = false;
        note = '';
        renderPause();
      } else if (cur === 'end') {
        renderEnd();
      }
    },
  };
}
