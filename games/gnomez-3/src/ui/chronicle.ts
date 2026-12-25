// The chronicle screen (E12.4): every life led, newest first, with totals. Full screen, appended to the shared #ui element.
// Touch first: every control is at least 44 px, the panel scrolls on a phone, Escape also closes it.
import type { LifeRecord, SpawnWay } from '../game/chronicle';

export interface ChronicleScreen { dispose(): void }

const STYLE_ID = 'gz3-chronicle-style';
const OVERLAY_ID = 'gz3-chronicle';
const DAY_TICKS = 1440;
const NOTES_MAX = 6;
const RANKS = ['Member', 'Trusted', 'Officer', 'Council', 'Leader'];

const CSS = `
#gz3-chronicle{position:fixed;inset:0;z-index:1100;display:flex;align-items:stretch;justify-content:center;box-sizing:border-box;
  background:rgba(12,14,10,.94);pointer-events:auto;color:#e8e4d6;font:15px/1.4 system-ui,sans-serif;
  padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left))}
#gz3-chronicle *{box-sizing:border-box}
.gz3-chr-panel{display:flex;flex-direction:column;width:min(640px,100%);max-height:100dvh;min-height:0;overflow:hidden;
  background:#1f2418;border:1px solid #5b6644;border-radius:12px}
.gz3-chr-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid #3d4630}
.gz3-chr-title{margin:0;font-size:22px;font-weight:700;color:#f0c060}
.gz3-chr-close{min-width:44px;min-height:44px;padding:6px 14px;border:0;border-radius:8px;background:#f0c060;color:#1a1a10;font:inherit;font-weight:700;cursor:pointer;touch-action:manipulation}
.gz3-chr-body{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 12px 16px;overscroll-behavior:contain}
.gz3-chr-totals{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;margin:0 0 12px;padding:0}
.gz3-chr-total{margin:0;padding:8px 10px;border-radius:8px;background:rgba(255,255,255,.06)}
.gz3-chr-total dt{font-size:12px;color:#c9ccb8}
.gz3-chr-total dd{margin:2px 0 0;font-size:16px;font-weight:700}
.gz3-chr-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.gz3-chr-card{margin:0;padding:10px 12px;border:1px solid #3d4630;border-radius:8px;background:#262d1d}
.gz3-chr-name{margin:0;font-size:17px;font-weight:700}
.gz3-chr-meta{margin:2px 0 0;font-size:13px;color:#c9ccb8}
.gz3-chr-facts{margin:6px 0 0;display:flex;flex-wrap:wrap;gap:4px 12px;font-size:13px}
.gz3-chr-notes{margin:6px 0 0;padding-left:18px;font-size:13px;font-style:italic;color:#e8e4d6}
.gz3-chr-empty{padding:24px 4px;text-align:center;color:#c9ccb8;font-style:italic}
`;

function ensureStyle(): void {
  if (document.getElementById(STYLE_ID)) return;
  const st = document.createElement('style');
  st.id = STYLE_ID;
  st.textContent = CSS;
  document.head.appendChild(st);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const SPAWN_TEXT: Record<SpawnWay, string> = { fresh: 'Fresh gnome', takeover: 'Taken over', kiln: 'Kiln' };

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function capitalise(s: string): string {
  const t = s.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'Cause unknown';
}

/** The most common cause of death; ties go to the most recent life. */
function commonCause(all: LifeRecord[]): string {
  const counts = new Map<string, number>();
  let best = '';
  let bestN = 0;
  for (let i = all.length - 1; i >= 0; i--) {
    const c = all[i].cause.trim() || 'unknown';
    const n = (counts.get(c) ?? 0) + 1;
    counts.set(c, n);
    if (n > bestN) { best = c; bestN = n; }
  }
  return best ? capitalise(best) : 'None yet';
}

function stat(label: string, value: string): HTMLElement {
  const wrap = el('div', 'gz3-chr-total');
  const dt = el('dt', undefined, label);
  const dd = el('dd', undefined, value);
  wrap.append(dt, dd);
  return wrap;
}

function card(life: LifeRecord): HTMLElement {
  const li = el('li', 'gz3-chr-card');
  const days = Math.max(0, life.stats.daysLived);
  const born = Math.max(0, Math.floor(life.bornTick / DAY_TICKS)) + 1;
  li.appendChild(el('h3', 'gz3-chr-name', life.name));
  li.appendChild(el('p', 'gz3-chr-meta', `Born Day ${born}. Lived ${plural(days, 'day', 'days')}. ${capitalise(life.cause)}.`));
  const rank = RANKS[Math.max(0, Math.min(RANKS.length - 1, Math.floor(life.rank)))];
  const began = SPAWN_TEXT[life.spawn] ?? String(life.spawn);
  const facts = el('p', 'gz3-chr-facts');
  facts.append(
    el('span', undefined, `Began: ${began}`),
    el('span', undefined, `Rank: ${rank}`),
  );
  if (life.folk > 0) facts.appendChild(el('span', undefined, `Folk: ${life.folk}`));
  facts.appendChild(el('span', undefined, `Searched: ${life.stats.searched}`));
  facts.appendChild(el('span', undefined, `Put down: ${life.stats.putDown}`));
  li.appendChild(facts);
  const notes = (life.notes ?? []).slice(0, NOTES_MAX);
  if (notes.length > 0) {
    const ul = el('ul', 'gz3-chr-notes');
    for (const n of notes) ul.appendChild(el('li', undefined, n));
    li.appendChild(ul);
  }
  return li;
}

export function showChronicle(ui: HTMLElement, opts: { lives: LifeRecord[]; onClose: () => void }): ChronicleScreen {
  ensureStyle();
  document.getElementById(OVERLAY_ID)?.remove();

  const all = opts.lives.slice();
  const overlay = el('div');
  overlay.id = OVERLAY_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'The chronicle');

  const panel = el('div', 'gz3-chr-panel');
  const head = el('div', 'gz3-chr-head');
  head.appendChild(el('h2', 'gz3-chr-title', 'The chronicle'));
  const close = el('button', 'gz3-chr-close', 'Close');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close the chronicle');
  head.appendChild(close);

  const body = el('div', 'gz3-chr-body');
  const totals = el('dl', 'gz3-chr-totals');
  const totalDays = all.reduce((s, l) => s + Math.max(0, l.stats.daysLived), 0);
  const longest = all.reduce((m, l) => Math.max(m, l.stats.daysLived), 0);
  const putDown = all.reduce((s, l) => s + l.stats.putDown, 0);
  totals.append(
    stat('Lives led', String(all.length)),
    stat('Days lived in total', String(totalDays)),
    stat('Longest life', plural(longest, 'day', 'days')),
    stat('Gnomes put down', String(putDown)),
    stat('Most common end', commonCause(all)),
  );
  body.appendChild(totals);

  if (all.length === 0) {
    body.appendChild(el('p', 'gz3-chr-empty', 'No lives yet.'));
  } else {
    const list = el('ul', 'gz3-chr-list');
    for (const l of all.slice().reverse()) list.appendChild(card(l));
    body.appendChild(list);
  }

  panel.append(head, body);
  overlay.appendChild(panel);
  ui.appendChild(overlay);

  let disposed = false;
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      doClose();
    }
  };
  function dispose(): void {
    if (disposed) return;
    disposed = true;
    document.removeEventListener('keydown', onKey);
    overlay.remove();
  }
  function doClose(): void {
    if (disposed) return;
    dispose();
    opts.onClose();
  }

  close.addEventListener('click', doClose);
  document.addEventListener('keydown', onKey);
  return { dispose };
}
