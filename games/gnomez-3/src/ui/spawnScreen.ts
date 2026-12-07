// The spawn screen: choose a life (fresh gnome, take over a living gnome, a gnome fired at a held Kiln).
// Appends its own container to `ui`. Touch first: every target is at least 44 px, nothing is hover-only.
import type { Difficulty, SpawnKind, TakeOverCandidate } from '../game/spawn';

export interface SpawnChoice { kind: SpawnKind; difficulty: Difficulty; takeOverUid?: number }
export interface SpawnScreen { dispose(): void }

const STYLE_ID = 'gz3-spawn-style';
const CSS = `
.gz3sp{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;background:rgba(10,12,8,.82);pointer-events:auto;
  padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));
  font:15px/1.35 ui-sans-serif,system-ui,sans-serif;color:#f3efe2;box-sizing:border-box}
.gz3sp *{box-sizing:border-box}
.gz3sp-card{display:flex;flex-direction:column;width:min(560px,100%);max-height:100dvh;max-height:calc(100dvh - 16px);background:#23281c;border:1px solid #5b6644;border-radius:12px;overflow:hidden}
.gz3sp-head{padding:12px 14px 6px}
.gz3sp-title{margin:0;font-size:20px;font-weight:700}
.gz3sp-note{margin:6px 0 0;color:#cdbf8e;font-style:italic}
.gz3sp-tabs{display:flex;gap:6px;padding:8px 14px}
.gz3sp-tab{flex:1;min-height:48px;padding:6px 8px;border:1px solid #5b6644;border-radius:8px;background:#2f3724;color:inherit;font:inherit;font-weight:600;cursor:pointer}
.gz3sp-tab[aria-selected=true]{background:#6c7d3f;border-color:#a9bd68}
.gz3sp-tab[disabled]{opacity:.45;cursor:default}
.gz3sp-body{flex:1;min-height:0;overflow:auto;padding:4px 14px 14px;-webkit-overflow-scrolling:touch}
.gz3sp-diffs{display:flex;flex-direction:column;gap:6px;margin:6px 0 12px}
.gz3sp-diff{display:flex;align-items:flex-start;gap:10px;min-height:48px;padding:8px 10px;border:1px solid #5b6644;border-radius:8px;background:#2a3121;cursor:pointer;text-align:left;color:inherit;font:inherit;width:100%}
.gz3sp-diff[aria-checked=true]{border-color:#a9bd68;background:#37422a}
.gz3sp-diff b{display:block}
.gz3sp-diff span{color:#c9ccb8;font-size:13px}
.gz3sp-go{display:block;width:100%;min-height:48px;padding:10px;border:0;border-radius:8px;background:#c9a23a;color:#1b1a10;font:inherit;font-weight:700;font-size:16px;cursor:pointer}
.gz3sp-go[disabled]{opacity:.4;cursor:default}
.gz3sp-cand{display:block;width:100%;min-height:56px;margin:0 0 8px;padding:8px 10px;border:1px solid #5b6644;border-radius:8px;background:#2a3121;color:inherit;font:inherit;text-align:left;cursor:pointer}
.gz3sp-cand:active{background:#37422a}
.gz3sp-row{display:flex;justify-content:space-between;gap:8px}
.gz3sp-bars{display:flex;gap:6px;margin-top:6px}
.gz3sp-bar{flex:1;font-size:11px;color:#c9ccb8}
.gz3sp-bar i{display:block;height:6px;margin-top:2px;border-radius:3px;background:#444b38;overflow:hidden}
.gz3sp-bar i u{display:block;height:100%;background:#8fb15a;text-decoration:none}
.gz3sp-bar.bad i u{background:#c4553d}
.gz3sp-hint{margin:6px 0 10px;color:#c9ccb8;font-size:13px}
.gz3sp-empty{padding:16px 4px;color:#c9ccb8}
.gz3sp-foot{display:flex;gap:8px;padding:8px 14px 12px;border-top:1px solid #5b6644}
.gz3sp-alt{flex:1;min-height:48px;padding:8px;border:1px solid #c9a23a;border-radius:8px;background:#2f3724;color:#f0c060;font:inherit;font-weight:600;cursor:pointer;touch-action:manipulation}
`;

type Tab = SpawnKind;

const DIFFS: Array<{ id: Difficulty; title: string; text: string }> = [
  { id: 'easy', title: 'Easy', text: 'Edge of a settlement' },
  { id: 'normal', title: 'Normal', text: 'Out on the road' },
  { id: 'hard', title: 'Hard', text: 'Deep in the wild' },
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function bar(label: string, value: number, max: number, badWhenHigh: boolean): HTMLElement {
  const pct = Math.max(0, Math.min(100, Math.round((value / max) * 100)));
  const wrap = el('div', 'gz3sp-bar' + ((badWhenHigh ? pct > 0 : pct < 30) ? ' bad' : ''));
  wrap.append(label);
  const track = el('i');
  const fill = el('u');
  fill.style.width = `${pct}%`;
  track.appendChild(fill);
  wrap.appendChild(track);
  return wrap;
}

export function showSpawnScreen(
  ui: HTMLElement,
  opts: {
    title?: string;
    candidates: () => TakeOverCandidate[];
    kilnAvailable: () => boolean;
    onChoose: (c: SpawnChoice) => void;
    note?: string;
    /** E12: shows a Watch button (Watch mode); shows a Chronicle button when onChronicle is given. */
    onWatch?: () => void;
    onChronicle?: () => void;
  },
): SpawnScreen {
  if (!document.getElementById(STYLE_ID)) {
    const st = el('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const root = el('div', 'gz3sp');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', opts.title ?? 'Choose a life');
  const card = el('div', 'gz3sp-card');
  const head = el('div', 'gz3sp-head');
  head.appendChild(el('h2', 'gz3sp-title', opts.title ?? 'Choose a life'));
  if (opts.note) head.appendChild(el('p', 'gz3sp-note', opts.note));
  const tabs = el('div', 'gz3sp-tabs');
  tabs.setAttribute('role', 'tablist');
  const body = el('div', 'gz3sp-body');
  card.append(head, tabs, body);
  if (opts.onWatch || opts.onChronicle) {
    const foot = el('div', 'gz3sp-foot');
    if (opts.onChronicle) {
      const chr = el('button', 'gz3sp-alt', 'Chronicle');
      chr.type = 'button';
      // The chronicle opens above this screen; the choice stays open behind it.
      chr.addEventListener('click', () => opts.onChronicle!());
      foot.appendChild(chr);
    }
    if (opts.onWatch) {
      const watch = el('button', 'gz3sp-alt', 'Watch the world');
      watch.type = 'button';
      watch.addEventListener('click', () => {
        if (disposed) return;
        dispose();
        opts.onWatch!();
      });
      foot.appendChild(watch);
    }
    card.appendChild(foot);
  }
  root.appendChild(card);

  let disposed = false;
  let tab: Tab = 'fresh';
  let difficulty: Difficulty = 'easy';
  const kilnOk = opts.kilnAvailable();

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    root.remove();
  };
  const choose = (c: SpawnChoice): void => {
    if (disposed) return;
    dispose();
    opts.onChoose(c);
  };

  const tabDefs: Array<{ id: Tab; label: string; disabled: boolean }> = [
    { id: 'fresh', label: 'Fresh gnome', disabled: false },
    { id: 'takeover', label: 'Take over a gnome', disabled: false },
    { id: 'kiln', label: 'Kiln', disabled: !kilnOk },
  ];
  const tabBtns = new Map<Tab, HTMLButtonElement>();
  for (const t of tabDefs) {
    const b = el('button', 'gz3sp-tab', t.label);
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.disabled = t.disabled;
    b.addEventListener('click', () => { if (!t.disabled) { tab = t.id; render(); } });
    tabBtns.set(t.id, b);
    tabs.appendChild(b);
  }

  const renderFresh = (): void => {
    body.appendChild(el('p', 'gz3sp-hint', 'A new gnome with little but a bit of food and water.'));
    const group = el('div', 'gz3sp-diffs');
    group.setAttribute('role', 'radiogroup');
    for (const d of DIFFS) {
      const b = el('button', 'gz3sp-diff');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(d.id === difficulty));
      const text = el('div');
      const t = el('b', undefined, d.title);
      const s = el('span', undefined, d.text);
      text.append(t, s);
      b.appendChild(text);
      b.addEventListener('click', () => { difficulty = d.id; render(); });
      group.appendChild(b);
    }
    const go = el('button', 'gz3sp-go', 'Start as a fresh gnome');
    go.type = 'button';
    go.addEventListener('click', () => choose({ kind: 'fresh', difficulty }));
    body.append(group, go);
  };

  const renderTakeOver = (): void => {
    body.appendChild(el('p', 'gz3sp-hint', 'Gnomes near here. Tap one to become them: their pack, faction and wounds come with them.'));
    let list: TakeOverCandidate[] = [];
    try { list = opts.candidates(); } catch (e) { console.warn('spawnScreen: candidates failed', e); }
    if (list.length === 0) {
      body.appendChild(el('div', 'gz3sp-empty', 'No gnomes about to take over.'));
      return;
    }
    for (const c of list) {
      const b = el('button', 'gz3sp-cand');
      b.type = 'button';
      const row = el('div', 'gz3sp-row');
      row.append(el('b', undefined, c.name), el('span', undefined, `${Math.round(c.distM)} m`));
      const note = el('div', undefined, c.note + (c.faction >= 0 ? ` (faction ${c.faction + 1})` : ''));
      const bars = el('div', 'gz3sp-bars');
      bars.append(bar('Health', c.hp, 100, false), bar('Food', c.hunger, 100, false), bar('Water', c.thirst, 100, false), bar('Infection', c.infection, 255, true));
      b.append(row, note, bars);
      b.addEventListener('click', () => choose({ kind: 'takeover', difficulty, takeOverUid: c.uid }));
      body.appendChild(b);
    }
  };

  const renderKiln = (): void => {
    if (!kilnOk) {
      body.appendChild(el('div', 'gz3sp-empty', 'Your faction holds no Kiln'));
      return;
    }
    body.appendChild(el('p', 'gz3sp-hint', 'A gnome fired fresh at the Kiln your faction holds, a member of that faction.'));
    const go = el('button', 'gz3sp-go', 'Choose the Kiln');
    go.type = 'button';
    go.addEventListener('click', () => choose({ kind: 'kiln', difficulty }));
    body.appendChild(go);
  };

  function render(): void {
    if (disposed) return;
    for (const [id, b] of tabBtns) b.setAttribute('aria-selected', String(id === tab));
    body.replaceChildren();
    body.scrollTop = 0;
    if (tab === 'fresh') renderFresh();
    else if (tab === 'takeover') renderTakeOver();
    else renderKiln();
  }

  // The Kiln tab says why it is greyed out even though it cannot be selected.
  if (!kilnOk) tabBtns.get('kiln')!.title = 'Your faction holds no Kiln';

  render();
  ui.appendChild(root);
  return { dispose };
}
