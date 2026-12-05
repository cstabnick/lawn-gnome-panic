// The Guide app on the Gnomlet tablet: Big Dog's tips. A mood line, then Controls (per device) and Systems (what lives
// where), and a button that replays the first-start walk-through (guideWalk.ts registers its starter here).
import { prefabIconElement } from '@lawn/prefabs';
import { registerGnomletApp, type GnomletCtx } from '../gnomlet/registry';
import { kitBtn, kitEl } from '../gnomlet/kit';
import { controlsFor, ensureGlyphStyle } from '../ui/glyphs';
import { currentPadFamily } from '../ui/inputSource';
import { readBigDogMood } from './bigDogMood';
import { CONTROLS_NOTES, MOOD_LINES, SYSTEMS, type GuideSet } from './guideText';

export interface GuideDeps {
  currentSet(): GuideSet;
  /** Persists "walk-through done". */
  markDone(): void;
}

let walkStarter: ((set: GuideSet) => void) | null = null;

/** guideWalk's creator calls this so the app's Replay button can start the walk-through. */
export function setGuideWalkStarter(fn: (set: GuideSet) => void): void {
  walkStarter = fn;
}

const SET_LABELS: readonly { set: GuideSet; label: string }[] = [
  { set: 'touch', label: 'Touch' },
  { set: 'keyboard', label: 'Keyboard' },
  { set: 'pad', label: 'Controller' },
];

function setButton(label: string, pressed: boolean, onClick: () => void): HTMLButtonElement {
  const b = kitBtn(label, onClick, 'ghost');
  b.setAttribute('aria-pressed', String(pressed));
  b.style.flex = '1 1 0';
  return b;
}

function buildControls(body: HTMLElement, initial: GuideSet): void {
  ensureGlyphStyle();
  let set = initial;
  const bar = kitEl('div', 'gnl-tabs');
  const table = kitEl('div', 'gnl-list');
  const note = kitEl('div', 'gnl-note');
  const buttons = new Map<GuideSet, HTMLButtonElement>();

  const paint = (): void => {
    for (const [s, b] of buttons) b.setAttribute('aria-pressed', String(s === set));
    table.replaceChildren();
    const glyphSet = set === 'pad' ? currentPadFamily() : set;
    for (const row of controlsFor(glyphSet)) {
      const line = kitEl('div');
      line.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;padding:6px 2px;'
        + 'border-bottom:1px solid rgba(255,255,255,.12);font-size:13px;min-width:0;';
      const name = kitEl('span', '', row.label);
      name.style.cssText = 'font-weight:700;min-width:0;overflow-wrap:anywhere;';
      const keys = kitEl('span');
      keys.style.cssText = 'text-align:right;flex:none;max-width:55%;overflow-wrap:anywhere;';
      keys.innerHTML = row.html; // controlsFor escapes its own text
      line.append(name, keys);
      table.append(line);
    }
    note.textContent = CONTROLS_NOTES[set];
  };

  for (const { set: s, label } of SET_LABELS) {
    const b = setButton(label, s === set, () => { set = s; paint(); });
    buttons.set(s, b);
    bar.append(b);
  }
  body.append(bar, table, note);
  paint();
}

function buildSystems(body: HTMLElement): void {
  const list = kitEl('div', 'gnl-list');
  for (const row of SYSTEMS) {
    const line = kitEl('div', 'gnl-card');
    const info = kitEl('div', 'gnl-card-info');
    const name = kitEl('div', 'gnl-card-title', row.name);
    const where = kitEl('div', 'gnl-meta', row.where);
    info.append(name, where);
    line.append(info);
    list.append(line);
  }
  body.append(list);
}

function open(root: HTMLElement, ctx: GnomletCtx, deps: GuideDeps): void {
  ctx.setTitle('Guide');
  root.classList.add('gnl-app-root');

  const head = kitEl('div', 'gnl-card');
  head.style.flexWrap = 'nowrap';
  const pic = kitEl('div', 'gnl-card-icon');
  pic.style.cssText += 'width:72px;height:72px;';
  pic.append(prefabIconElement('giant-fetch-dog', '🐕', 72));
  const say = kitEl('div', 'gnl-card-title', MOOD_LINES[readBigDogMood().mood]);
  say.style.cssText = 'flex:1 1 auto;min-width:0;font-weight:600;line-height:1.35;';
  head.append(pic, say);

  const tabs = kitEl('div', 'gnl-tabs');
  const body = kitEl('div');
  body.style.cssText = 'display:flex;flex-direction:column;gap:8px;min-width:0;';
  const tabBtns = new Map<string, HTMLButtonElement>();
  const show = (which: 'controls' | 'systems'): void => {
    for (const [k, b] of tabBtns) b.setAttribute('aria-pressed', String(k === which));
    body.replaceChildren();
    if (which === 'controls') buildControls(body, deps.currentSet());
    else buildSystems(body);
  };
  for (const [id, label] of [['controls', 'Controls'], ['systems', 'Systems']] as const) {
    const b = kitBtn(label, () => show(id), 'ghost');
    b.style.flex = '1 1 0';
    tabBtns.set(id, b);
    tabs.append(b);
  }

  const replay = kitBtn('Replay walk-through', () => {
    const set = deps.currentSet();
    ctx.close();
    walkStarter?.(set);
  }, 'ghost');
  replay.style.alignSelf = 'flex-start';
  replay.style.fontSize = '12px';

  root.append(head, tabs, body, replay);
  show('controls');
}

export function registerGuideApp(deps: GuideDeps): void {
  registerGnomletApp({
    id: 'guide',
    label: 'Guide',
    icon: '🐕',
    group: 'system',
    order: 5,
    detail: () => "Big Dog's tips",
    open: (root, ctx) => { open(root, ctx, deps); },
  });
}
