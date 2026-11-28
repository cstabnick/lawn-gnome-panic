// Title, mission failed, stage clear, pause and ending screens. Each is a full-screen overlay appended to #ui.
import { createVolumeButton, createVolumeStore } from '@arcade/volume';
import type { StageDef, World } from '../types';

export interface TitleChoice { action: 'new' | 'continue' }

const STYLE_ID = 'hp-menu-style';
const KEY_CONTROLS = 'Move WASD/stick · Crawl C · Still Q (hold) · Bonk/Use E · Hide E (at a pot) · Throw F · Radio R · Pause Esc';
const TOUCH_CONTROLS = 'Left thumb: move · STILL (hold) to freeze as an ornament · BONK to knock out or use · HIDE under pots (the BONK button) · crawl through tall grass · Tap to advance calls';
const CONTROLS = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? TOUCH_CONTROLS : KEY_CONTROLS;
const QUIPS = [
  'Cracked, not shattered. Glue up and go again.',
  'Nobody expects a hedge to be quiet. Be quieter.',
  'The mower was not even running. That is the worst part.',
  'Procedure says wait. Procedure was not wrong.',
  'Thirty seconds of nothing, then all of the trouble. Again.',
];

const CSS = `
.hp-screen{position:absolute;inset:0;pointer-events:auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
  padding:calc(16px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left));
  background:radial-gradient(ellipse at center,#0d1f12 0%,#050a06 75%,#000 100%);color:#9fe8a8;font-family:ui-monospace,Consolas,'Courier New',monospace;
  text-align:center;overflow:hidden;box-sizing:border-box;text-shadow:0 0 6px rgba(120,255,150,.55);}
.hp-screen::after{content:'';position:absolute;inset:0;pointer-events:none;
  background:repeating-linear-gradient(to bottom,rgba(0,0,0,0) 0,rgba(0,0,0,0) 2px,rgba(0,0,0,.28) 3px,rgba(0,0,0,0) 4px);}
.hp-screen > *{position:relative;z-index:1;}
.hp-title{font-size:clamp(28px,8vw,56px);font-weight:700;letter-spacing:.12em;margin:0;}
.hp-sub{font-size:clamp(12px,3vw,16px);letter-spacing:.2em;opacity:.8;margin:0;}
.hp-big{font-size:clamp(26px,7vw,48px);font-weight:700;letter-spacing:.1em;margin:0;}
.hp-red{color:#ff6b5e;text-shadow:0 0 8px rgba(255,80,70,.6);}
.hp-stats{font-size:15px;line-height:1.7;margin:0;}
.hp-quip{font-size:15px;max-width:34em;margin:0;font-style:italic;}
.hp-btns{display:flex;flex-direction:column;gap:10px;width:min(280px,80vw);}
.hp-btn{min-height:48px;padding:10px 16px;font:inherit;font-size:16px;letter-spacing:.14em;color:#9fe8a8;background:rgba(10,30,14,.85);
  border:1px solid #3c8a4c;border-radius:4px;cursor:pointer;touch-action:manipulation;box-shadow:0 0 10px rgba(90,255,130,.15);}
.hp-btn:hover,.hp-btn:focus-visible{outline:none;background:#153d1e;border-color:#8ff7a6;box-shadow:0 0 14px rgba(120,255,150,.45);}
.hp-btn.hp-primary{color:#d8ffe0;border-color:#8ff7a6;}
.hp-foot{font-size:12px;opacity:.7;max-width:40em;margin:0;}
.hp-vol{position:absolute;top:calc(10px + env(safe-area-inset-top));right:calc(10px + env(safe-area-inset-right));z-index:2;}
.hp-hedge{position:relative;width:min(260px,60vw);height:70px;}
.hp-hedge span{position:absolute;bottom:0;border-radius:50% 50% 30% 30%;background:linear-gradient(#2f7a3d,#153d1e);
  box-shadow:0 0 12px rgba(90,255,130,.25);animation:hp-drift 7s ease-in-out infinite alternate;}
.hp-hedge span:nth-child(1){left:0;width:46%;height:70%;}
.hp-hedge span:nth-child(2){left:30%;width:40%;height:100%;animation-delay:-2s;}
.hp-hedge span:nth-child(3){left:60%;width:40%;height:75%;animation-delay:-4s;}
@keyframes hp-drift{from{transform:translateX(-6px);}to{transform:translateX(6px);}}
.hp-rank{font-size:clamp(22px,6vw,36px);font-weight:700;letter-spacing:.2em;color:#e8ffe0;}
.hp-credits{font-size:clamp(14px,3.5vw,18px);line-height:1.8;}
`;

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

/** A focusable button. Native buttons already fire on Enter and Space. */
function button(label: string, primary = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = primary ? 'hp-btn hp-primary' : 'hp-btn';
  b.textContent = label;
  return b;
}

function text(tag: string, className: string, content: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = content;
  return el;
}

/** Arrow keys move focus between the buttons of a screen. */
function wireArrowNav(el: HTMLElement): void {
  el.addEventListener('keydown', (e) => {
    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('button.hp-btn'));
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let next = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (i + 1) % buttons.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (i - 1 + buttons.length) % buttons.length;
    if (next < 0) return;
    e.preventDefault();
    buttons[next].focus();
  });
}

/**
 * Mounts a full-screen overlay, runs `build` to fill it, and resolves with the value `finish` receives.
 * Cleanups registered with `onCleanup` run and the overlay is removed when it finishes.
 */
function mount<T>(
  ui: HTMLElement,
  build: (el: HTMLDivElement, finish: (v: T) => void, onCleanup: (fn: () => void) => void) => void,
): Promise<T> {
  ensureStyle();
  return new Promise<T>((resolve) => {
    const el = document.createElement('div');
    el.className = 'hp-screen';
    ui.appendChild(el);
    const cleanups: Array<() => void> = [];
    let done = false;
    const finish = (v: T) => {
      if (done) return;
      done = true;
      for (const c of cleanups) c();
      el.remove();
      resolve(v);
    };
    build(el, finish, (fn) => cleanups.push(fn));
    wireArrowNav(el);
    el.querySelector<HTMLButtonElement>('button.hp-btn')?.focus();
  });
}

function fmtTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function showTitle(ui: HTMLElement, canContinue: boolean): Promise<TitleChoice> {
  return mount<TitleChoice>(ui, (el, finish) => {
    const hedge = document.createElement('div');
    hedge.className = 'hp-hedge';
    hedge.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 3; i++) hedge.appendChild(document.createElement('span'));

    const btns = document.createElement('div');
    btns.className = 'hp-btns';
    const newBtn = button('NEW MISSION', true);
    newBtn.addEventListener('click', () => finish({ action: 'new' }));
    btns.appendChild(newBtn);
    if (canContinue) {
      const cont = button('CONTINUE');
      cont.addEventListener('click', () => finish({ action: 'continue' }));
      btns.appendChild(cont);
    }

    const volWrap = document.createElement('div');
    volWrap.className = 'hp-vol';
    createVolumeButton(volWrap, createVolumeStore());

    el.append(
      volWrap,
      text('h1', 'hp-title', 'METAL GNOME'),
      text('p', 'hp-sub', 'Tactical Lawn Ornament Action'),
      hedge,
      btns,
      text('p', 'hp-foot', CONTROLS),
    );
  });
}

export function showMissionFailed(ui: HTMLElement): Promise<'retry' | 'title'> {
  const quip = QUIPS[Math.floor(Math.random() * QUIPS.length)];
  return mount<'retry' | 'title'>(ui, (el, finish) => {
    const btns = document.createElement('div');
    btns.className = 'hp-btns';
    const retry = button('CONTINUE', true);
    retry.addEventListener('click', () => finish('retry'));
    const title = button('QUIT TO TITLE');
    title.addEventListener('click', () => finish('title'));
    btns.append(retry, title);
    el.append(text('h1', 'hp-big hp-red', 'MISSION FAILED'), text('p', 'hp-quip', quip), btns);
  });
}

function rankFor(alerts: number): string {
  if (alerts === 0) return 'GHOST';
  if (alerts <= 2) return 'HEDGEHOG';
  return 'GARDEN HOSE';
}

export function showStageClear(ui: HTMLElement, world: World, next: StageDef | null): Promise<void> {
  const { stats } = world;
  return mount<void>(ui, (el, finish, onCleanup) => {
    const timer = window.setTimeout(() => finish(undefined), 6000);
    onCleanup(() => window.clearTimeout(timer));

    const stageLine = `${world.stage.title}${world.stage.subtitle ? ` · ${world.stage.subtitle}` : ''}`;
    const statLine = `Time ${fmtTime(stats.time)}  ·  Alerts ${stats.alerts}  ·  Bonks ${stats.bonks}  ·  Ornament dodges ${stats.ornamentDodges}`;
    const proceed = button('PROCEED', true);
    proceed.addEventListener('click', () => finish(undefined));
    el.append(
      text('h1', 'hp-big', 'AREA CLEAR'),
      text('p', 'hp-sub', stageLine),
      text('p', 'hp-stats', statLine),
      text('div', 'hp-rank', rankFor(stats.alerts)),
      text('p', 'hp-sub', next ? `Next: ${next.title}` : 'Next: the Metal Gnome'),
      proceed,
    );
  });
}

export function showPause(ui: HTMLElement): Promise<'resume' | 'title'> {
  return mount<'resume' | 'title'>(ui, (el, finish, onCleanup) => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finish('resume');
      }
    };
    window.addEventListener('keydown', onKey);
    onCleanup(() => window.removeEventListener('keydown', onKey));

    const btns = document.createElement('div');
    btns.className = 'hp-btns';
    const resume = button('RESUME', true);
    resume.addEventListener('click', () => finish('resume'));
    const title = button('QUIT TO TITLE');
    title.addEventListener('click', () => finish('title'));
    btns.append(resume, title);
    el.append(text('h1', 'hp-big', 'PAUSED'), btns);
  });
}

export function showEnding(ui: HTMLElement, totals: { alerts: number; bonks: number; time: number }): Promise<void> {
  return mount<void>(ui, (el, finish) => {
    const back = button('BACK TO TITLE', true);
    back.addEventListener('click', () => finish(undefined));
    el.append(
      text('h1', 'hp-big', 'MISSION COMPLETE'),
      text('p', 'hp-stats', `Time ${fmtTime(totals.time)}  ·  Alerts ${totals.alerts}  ·  Bonks ${totals.bonks}`),
      text('p', 'hp-credits', 'Thank you for holding the line.'),
      text('p', 'hp-credits', 'The hedges held. The Metal Gnome did not.'),
      text('p', 'hp-credits', 'Metal Gnome: a gnome-sized stealth game.'),
      back,
    );
  });
}
