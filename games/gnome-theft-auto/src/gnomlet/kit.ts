// The Gnomlet's visual kit (R1 FX20, D37 / G9#6): one look for every app that renders inside the tablet. The CSS is
// part of GNOMLET_CSS (scoped under #gta-gnomlet); the helpers build the same DOM so apps carry no inline styles.
//
//   root.append(kitSection('Owed'), kitCard({ title: 'Clay-Mart Kiln-Debt', meta: [formatAcorns(5000)],
//     chip: kitChip('Yours', 'yours'), actions: [kitBtn('Pay 50', pay)] }));
//   root.append(kitEmpty({ icon: '🏠', text: 'No home yet.', action: { label: 'Show on map', run: showOnMap } }));
//
// Rules: titles in Title Case, detail lines in sentence case, "—" for none, "·" between facts, numbers through
// formatAcorns. Lists that scroll use `.gnl-list` (its children never shrink: the G9#4 overlap).

export const KIT_CSS = `
#gta-gnomlet .gnl-app-root{display:flex;flex-direction:column;gap:8px;min-width:0;}
#gta-gnomlet .gnl-app-root > *{flex:none;}
#gta-gnomlet .gnl-app-root button{font-family:inherit;}
#gta-gnomlet .gnl-section{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#ffd23f;margin:14px 2px 2px;}
#gta-gnomlet .gnl-section:first-child{margin-top:2px;}
#gta-gnomlet .gnl-list{display:flex;flex-direction:column;gap:8px;}
#gta-gnomlet .gnl-list > *{flex:none;}
#gta-gnomlet .gnl-card{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 12px;border-radius:12px;box-sizing:border-box;
background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);min-width:0;flex:none;}
#gta-gnomlet .gnl-card-info{flex:1 1 180px;min-width:0;display:flex;flex-direction:column;gap:2px;}
#gta-gnomlet .gnl-card-icon{flex:none;width:40px;height:40px;display:flex;align-items:center;justify-content:center;font-size:26px;}
#gta-gnomlet .gnl-card-title{font-size:15px;font-weight:800;overflow-wrap:anywhere;}
#gta-gnomlet .gnl-meta{font-size:12px;font-weight:400;opacity:.8;line-height:1.3;overflow-wrap:anywhere;}
#gta-gnomlet .gnl-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}
#gta-gnomlet .gnl-card > .gnl-stats{flex:1 1 100%;}
#gta-gnomlet .gnl-btn{min-width:44px;min-height:44px;padding:0 14px;border-radius:10px;border:2px solid #ffd23f;box-sizing:border-box;
background:rgba(255,210,63,.16);color:#ffd23f;font:800 14px system-ui,sans-serif;cursor:pointer;touch-action:manipulation;max-width:100%;}
#gta-gnomlet .gnl-btn--ghost{border-color:rgba(255,255,255,.28);background:rgba(255,255,255,.06);color:#fff;}
#gta-gnomlet .gnl-btn:disabled{opacity:.45;cursor:default;}
#gta-gnomlet .gnl-btn[aria-pressed="true"]{border-color:#ffd23f;background:rgba(255,210,63,.22);color:#ffd23f;}
#gta-gnomlet .gnl-stats{display:grid;grid-template-columns:1fr auto;gap:3px 12px;font-size:13px;align-items:baseline;max-width:420px;}
#gta-gnomlet .gnl-stat-label{font-weight:400;opacity:.8;}
#gta-gnomlet .gnl-stat-value{font-weight:700;font-variant-numeric:tabular-nums;text-align:right;}
#gta-gnomlet .gnl-chip{display:inline-flex;align-items:center;min-height:24px;padding:0 9px;border-radius:12px;font-size:11px;font-weight:800;
letter-spacing:.03em;white-space:nowrap;border:1px solid currentColor;flex:none;}
#gta-gnomlet .gnl-chip--yours{color:#7bd67b;}
#gta-gnomlet .gnl-chip--sale{color:#ffd23f;}
#gta-gnomlet .gnl-chip--locked{color:rgba(255,255,255,.55);}
#gta-gnomlet .gnl-chip--info{color:#7cf0ff;}
#gta-gnomlet .gnl-tabs{display:flex;flex-wrap:wrap;gap:8px;}
#gta-gnomlet .gnl-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;
padding:28px 16px;min-height:220px;box-sizing:border-box;}
#gta-gnomlet .gnl-empty-ic{font-size:56px;line-height:1;filter:drop-shadow(0 4px 8px rgba(0,0,0,.35));}
#gta-gnomlet .gnl-empty-text{font-size:14px;font-weight:600;max-width:34em;line-height:1.35;opacity:.92;}
#gta-gnomlet .gnl-msg{font-size:13px;color:#ffb3a0;min-height:18px;}
#gta-gnomlet .gnl-msg:empty{min-height:0;}
#gta-gnomlet .gnl-note{font-size:12px;font-weight:400;opacity:.75;line-height:1.35;}
#gta-gnomlet .gnl-tick{color:#7bd67b;font-weight:800;}
`;

/** "—", the one way to write "none" in the tablet. */
export const NONE = '—';

/** 5000 → "5,000 🌰". The one way to write an Acorn amount (G9#20). Negative amounts keep their sign. */
export function formatAcorns(n: number): string {
  return `${groupThousands(n)} 🌰`;
}

/** 5000 → "5,000" (no glyph), for "Kiln-Debt: 5,000"-style lines. */
export function groupThousands(n: number): string {
  const v = Math.round(Number.isFinite(n) ? n : 0);
  const s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return v < 0 ? `-${s}` : s;
}

/** "no runs yet" → "No runs yet" (detail lines are sentence case). */
export function sentenceCase(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

export function kitEl<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** A yellow section heading. */
export function kitSection(title: string): HTMLElement {
  return kitEl('div', 'gnl-section', title);
}

/** A button: 'primary' is the yellow outline (like Options), 'ghost' the quiet one. */
export function kitBtn(label: string, onClick: () => void, variant: 'primary' | 'ghost' = 'primary'): HTMLButtonElement {
  const b = kitEl('button', variant === 'ghost' ? 'gnl-btn gnl-btn--ghost' : 'gnl-btn', label);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

export type ChipTone = 'yours' | 'sale' | 'locked' | 'info';

/** A small status pill: Yours (green), For sale (yellow), Locked (grey), info (cyan). */
export function kitChip(text: string, tone: ChipTone): HTMLElement {
  return kitEl('span', `gnl-chip gnl-chip--${tone}`, text);
}

/** Label / value rows ("Best" / "1:02.4"). A missing value prints "—". */
export function kitStats(rows: readonly (readonly [string, string | number | null | undefined])[]): HTMLElement {
  const box = kitEl('div', 'gnl-stats');
  for (const [label, value] of rows) {
    box.append(kitEl('span', 'gnl-stat-label', label),
      kitEl('span', 'gnl-stat-value', value === null || value === undefined || value === '' ? NONE : String(value)));
  }
  return box;
}

export interface KitCardOpts {
  title?: string;
  /** An emoji, or an element (a prefab icon). */
  icon?: string | HTMLElement;
  /** Lines under the title, sentence case. */
  meta?: readonly string[];
  /** A status chip on the right. */
  chip?: HTMLElement;
  stats?: readonly (readonly [string, string | number | null | undefined])[];
  actions?: readonly HTMLElement[];
}

/** A card: icon, title, meta lines, optional chip, stats and a row of actions. */
export function kitCard(o: KitCardOpts = {}): HTMLElement {
  const card = kitEl('div', 'gnl-card');
  if (o.icon !== undefined) {
    const ic = kitEl('div', 'gnl-card-icon');
    if (typeof o.icon === 'string') ic.textContent = o.icon;
    else ic.append(o.icon);
    card.append(ic);
  }
  const info = kitEl('div', 'gnl-card-info');
  if (o.title) info.append(kitEl('div', 'gnl-card-title', o.title));
  for (const m of o.meta ?? []) info.append(kitEl('div', 'gnl-meta', m));
  card.append(info);
  if (o.chip) card.append(o.chip);
  if (o.stats?.length) card.append(kitStats(o.stats));
  if (o.actions?.length) {
    const a = kitEl('div', 'gnl-actions');
    a.append(...o.actions);
    card.append(a);
  }
  return card;
}

/** An empty state: a big icon, one line of flavour, and at most one action (G9#7). */
export function kitEmpty(o: { icon: string; text: string; action?: { label: string; run: () => void } }): HTMLElement {
  const box = kitEl('div', 'gnl-empty');
  box.append(kitEl('div', 'gnl-empty-ic', o.icon), kitEl('div', 'gnl-empty-text', o.text));
  if (o.action) box.append(kitBtn(o.action.label, o.action.run));
  return box;
}

/** A row of tab buttons (aria-pressed marks the current one). */
export function kitTabs<T extends string>(tabs: readonly { id: T; label: string }[], current: T, pick: (id: T) => void): HTMLElement {
  const row = kitEl('div', 'gnl-tabs');
  for (const t of tabs) {
    const b = kitBtn(t.label, () => pick(t.id), 'ghost');
    b.setAttribute('aria-pressed', String(t.id === current));
    b.dataset.tab = t.id;
    row.append(b);
  }
  return row;
}

/** A status line (errors, "Not enough Acorns."), empty when quiet. */
export function kitMsg(text = ''): HTMLElement {
  const m = kitEl('div', 'gnl-msg', text);
  m.setAttribute('role', 'status');
  return m;
}
