// Faction board (E10.1): a notebook-style panel for leading a society. Desktop: side panel docked right (~420 px).
// Phone (max-width 600px): full-screen sheet. One container (#gz3-board) appended to the shared #ui; #ui itself is
// never restyled. A round "Fac" button toggles it, as does the G key (F boards and leaves vehicles); Escape closes. DOM is built with createElement
// and textContent only. Pure helpers (approvalLabel, describeMask, policySummary, nextStepper) are exported for tests.
import type { FactionPolicy } from '../game/types';
import type { BoardHost, BoardView, MemberRow } from './societyHost';
import { ARCHETYPES, LEVEL_NAMES, ORDER_LABELS, POLICY_SECTIONS } from '../game/society';
import type { OrderSpec, PayItem, PolicySection } from '../game/society';
import { PANEL_EVENT } from './talk';

export interface FactionBoard {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  /** Re-reads host.view() and redraws (the board also refreshes itself once a second while open). */
  refresh(): void;
  dispose(): void;
}

// ---------- pure helpers ----------

/** Members' mood word for an approval value 0..100. */
export function approvalLabel(approval: number): string {
  if (approval >= 75) return 'Loved';
  if (approval >= 55) return 'Content';
  if (approval >= 35) return 'Uneasy';
  if (approval >= 15) return 'Angry';
  return 'Furious';
}

/** Names of the set bits (bit i = names[i]; empty names are skipped), or "any" when the mask is 0. */
export function describeMask(mask: number, names: readonly string[]): string {
  if (!mask) return 'any';
  const out: string[] = [];
  for (let i = 0; i < names.length; i++) if (names[i] && (mask & (1 << i))) out.push(names[i]);
  return out.length ? out.join(', ') : 'any';
}

const SKILL_BITS = ['handler', '', 'chemist', 'engineer'] as const; // masks 1, 4, 8 (bit 1 is unused)
const FOLK_BITS = ['gnome', 'goblin'] as const;
const RECRUIT_MODES = ['recruit', 'pause', 'closed'] as const;
const RECRUITERS = ['you only', 'officer', 'open'] as const;
const RATIONS = ['normal', 'lean', 'feast'] as const;
const SERUMS = ['hoard', 'ration', 'sell'] as const;
const STANCES = ['never', 'defend', 'opportunist'] as const;
const EXPANSIONS = ['pull back', 'hold', 'grow'] as const;
const WORK_NAMES = ['scavenge', 'farm', 'guard', 'build', 'research', 'haul', 'trade'] as const;
const SECTION_TITLES: Record<PolicySection, string> = {
  size: 'Size', who: 'Who', recruiting: 'Recruiting', work: 'Work', rationing: 'Rationing', stance: 'Stance', expansion: 'Expansion', build: 'Build',
};
const SECTION_BIT: Record<PolicySection, number> = { size: 1, who: 2, recruiting: 4, work: 8, rationing: 16, stance: 32, expansion: 64, build: 128 };
const DEFAULT_BUILD = ['water', 'workshop', 'clinic', 'power', 'tower', 'radio', 'greenhouse', 'wall'];

/** One summary line per policy section, "Auto" when the section is on Auto. */
export function policySummary(p: FactionPolicy, auto: Record<string, boolean>): string[] {
  const at = <T>(a: readonly T[], i: number): T | string => (i >= 0 && i < a.length ? a[i] : '?');
  const lines: Record<PolicySection, string> = {
    size: `${p.popCap ? `cap ${p.popCap * 4}` : 'no cap'}, ${at(RECRUIT_MODES, p.recruitMode)}`,
    who: `types ${describeMask(p.archetypeMask, ARCHETYPES)}; skills ${describeMask(p.skillMask, SKILL_BITS)}; folk ${describeMask(p.folkMask, FOLK_BITS)}`,
    recruiting: `${at(RECRUITERS, p.recruiter)}`,
    work: WORK_NAMES.map((n, i) => `${n} ${p.work[i] ? p.work[i] : 'auto'}`).join(', '),
    rationing: `${at(RATIONS, p.rationing)}; serum ${at(SERUMS, p.serumPolicy)}`,
    stance: `war ${at(STANCES, p.warStance)}`,
    expansion: `${at(EXPANSIONS, p.expansion)}; target ${p.targetSite === 255 ? 'none' : `site ${p.targetSite}`}`,
    build: p.buildQueue.some((b) => b !== 255) ? p.buildQueue.filter((b) => b !== 255).map((b) => DEFAULT_BUILD[b] ?? `#${b}`).join(', ') : 'empty',
  };
  return POLICY_SECTIONS.map((s) => `${SECTION_TITLES[s]}: ${auto[s] ? 'Auto' : lines[s]}`);
}

/** value moved one step in dir, clamped to 0..max. */
export function nextStepper(value: number, dir: 1 | -1, step: number, max: number): number {
  return Math.max(0, Math.min(max, value + dir * step));
}

// ---------- DOM ----------

const CSS = `
#gz3-board{position:fixed;inset:0;pointer-events:none;z-index:7;font:500 14px ui-sans-serif,system-ui,sans-serif;color:#2b2113;}
#gz3-board *{box-sizing:border-box;}
#gz3-board .fb-fab{position:absolute;right:calc(8px + env(safe-area-inset-right,0px));top:calc(36% + 168px);width:48px;height:48px;min-width:44px;min-height:44px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:rgba(20,30,20,.55);color:#fff;font:700 13px ui-sans-serif,system-ui,sans-serif;padding:0;pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;cursor:pointer;}
#gz3-board .fb-fab.fb-on{background:rgba(255,213,74,.85);color:#1a1a10;}
#gz3-board .fb-panel{position:absolute;top:0;right:0;bottom:0;width:420px;max-width:100vw;display:none;flex-direction:column;pointer-events:auto;background:#f1e6c8;border-left:3px solid #6b4f2a;box-shadow:-4px 0 14px rgba(0,0,0,.45);padding-right:env(safe-area-inset-right,0px);padding-bottom:env(safe-area-inset-bottom,0px);}
#gz3-board .fb-panel.fb-open{display:flex;}
#gz3-board .fb-head{flex:none;background:#e3d3a6;border-bottom:2px solid #6b4f2a;padding-top:env(safe-area-inset-top,0px);}
#gz3-board .fb-title{display:flex;align-items:center;justify-content:space-between;padding:4px 8px;font:700 16px ui-serif,Georgia,serif;}
#gz3-board .fb-tabs{display:flex;overflow-x:auto;gap:4px;padding:0 6px 6px;-webkit-overflow-scrolling:touch;}
#gz3-board .fb-body{flex:1;overflow-y:auto;padding:8px 10px 16px;-webkit-overflow-scrolling:touch;}
#gz3-board button,#gz3-board select{min-height:44px;font:600 13px ui-sans-serif,system-ui,sans-serif;border-radius:8px;border:2px solid #6b4f2a;background:#fff8e1;color:#2b2113;padding:4px 10px;touch-action:manipulation;cursor:pointer;}
#gz3-board button:disabled{opacity:.45;cursor:default;}
#gz3-board button.fb-tab{flex:none;}
#gz3-board button.fb-tab.fb-sel,#gz3-board button.fb-sel{background:#6b4f2a;color:#fff8e1;}
#gz3-board button.fb-big{width:100%;min-height:56px;font-size:16px;background:#4d7c2a;color:#fff;border-color:#2f4f18;}
#gz3-board button.fb-warn{background:#a8402a;color:#fff;border-color:#6a2312;}
#gz3-board button.fb-x{min-width:44px;}
#gz3-board .fb-card{background:#fbf4de;border:1px solid #b79a5e;border-radius:10px;padding:8px;margin:0 0 8px;}
#gz3-board .fb-card h3{margin:0 0 6px;font:700 14px ui-serif,Georgia,serif;display:flex;justify-content:space-between;align-items:center;gap:6px;}
#gz3-board .fb-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0;}
#gz3-board .fb-sub{font-size:12px;color:#6b5a3a;margin:2px 0;}
#gz3-board .fb-bar{position:relative;height:12px;background:#d9c9a0;border-radius:6px;overflow:hidden;flex:1;min-width:80px;}
#gz3-board .fb-bar>i{position:absolute;left:0;top:0;bottom:0;background:#6a9a3a;}
#gz3-board .fb-bar>b{position:absolute;top:0;bottom:0;width:2px;background:#a8402a;}
#gz3-board .fb-thin{height:6px;border-radius:3px;}
#gz3-board .fb-badge{display:inline-block;padding:1px 6px;border-radius:9px;font-size:11px;font-weight:700;background:#d9c9a0;}
#gz3-board .fb-active{background:#f3d36b;}#gz3-board .fb-done{background:#9ccc7a;}#gz3-board .fb-failed{background:#e0897a;}
#gz3-board .fb-mem{border-bottom:1px solid #d9c9a0;padding:6px 2px;min-height:44px;cursor:pointer;}
#gz3-board .fb-toast{background:#2b2113;color:#fff8e1;border-radius:8px;padding:6px 10px;margin:0 0 8px;font-size:13px;}
#gz3-board .fb-ok{color:#2f6a18;font-weight:700;}#gz3-board .fb-bad{color:#a8402a;font-weight:700;}
#gz3-board .fb-step{display:inline-flex;align-items:center;gap:4px;}
#gz3-board .fb-step span{min-width:36px;text-align:center;font-weight:700;}
@media (max-width:600px){#gz3-board .fb-panel{width:100%;border-left:0;padding-left:env(safe-area-inset-left,0px);}}
`;

type TabId = 'overview' | 'policies' | 'people' | 'orders';
const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' }, { id: 'policies', label: 'Policies' }, { id: 'people', label: 'People' }, { id: 'orders', label: 'Orders' },
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function isTypingTarget(t: EventTarget | null): boolean {
  const e = t as HTMLElement | null;
  if (!e || !e.tagName) return false;
  return e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable;
}

export function createFactionBoard(ui: HTMLElement, host: BoardHost, opts?: { onClose?: () => void }): FactionBoard {
  let opened = false;
  let tab: TabId = 'overview';
  let toast = '';
  let confirm: 'coup' | 'breakaway' | null = null;
  let expanded = -1;
  const squad = new Set<number>();
  let pledgeStance = 1;
  const orderForm = { kind: 1, target: 'here', members: 'ticked' as 'ticked' | 'guards' | 'best', n: 3, duration: 720 };
  let timer: ReturnType<typeof setInterval> | null = null;

  const root = el('div');
  root.id = 'gz3-board';
  const style = el('style');
  style.textContent = CSS;
  const fab = el('button', 'fb-fab', 'Fac');
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Faction board');
  const panel = el('div', 'fb-panel');
  const head = el('div', 'fb-head');
  const titleRow = el('div', 'fb-title');
  const titleText = el('span', undefined, 'Faction');
  const closeBtn = el('button', 'fb-x', 'Close');
  closeBtn.type = 'button';
  titleRow.append(titleText, closeBtn);
  const tabs = el('div', 'fb-tabs');
  head.append(titleRow, tabs);
  const body = el('div', 'fb-body');
  panel.append(head, body);
  root.append(style, fab, panel);
  ui.append(root);

  // Panel coordination: opening the board closes the talk panel (and vice versa). The document attribute lets the
  // achievement toast stack step aside from the board header.
  const onPanel = (e: Event): void => {
    if ((e as CustomEvent).detail === 'talk' && opened) close();
  };
  document.addEventListener(PANEL_EVENT, onPanel);

  const say = (msg: string): void => { toast = msg; render(); };
  const mkBtn = (label: string, fn: () => void, o?: { sel?: boolean; disabled?: boolean; cls?: string }): HTMLButtonElement => {
    const b = el('button', o?.cls ?? '', label);
    b.type = 'button';
    if (o?.sel) b.classList.add('fb-sel');
    b.disabled = !!o?.disabled;
    b.addEventListener('click', fn);
    return b;
  };
  const bar = (v: number, max: number, thin?: boolean, mark?: number): HTMLElement => {
    const b = el('div', thin ? 'fb-bar fb-thin' : 'fb-bar');
    const i = el('i');
    i.style.width = `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
    b.append(i);
    if (mark !== undefined) { const m = el('b'); m.style.left = `${(mark / max) * 100}%`; b.append(m); }
    return b;
  };
  const stepper = (value: number, shown: string, step: number, max: number, onSet: (v: number) => void, disabled: boolean): HTMLElement => {
    const w = el('span', 'fb-step');
    w.append(mkBtn('-', () => onSet(nextStepper(value, -1, step, max)), { disabled }), el('span', undefined, shown), mkBtn('+', () => onSet(nextStepper(value, 1, step, max)), { disabled }));
    return w;
  };
  const choice = (names: readonly string[], cur: number, onPick: (i: number) => void, disabled: boolean): HTMLElement => {
    const r = el('div', 'fb-row');
    names.forEach((n, i) => r.append(mkBtn(n, () => onPick(i), { sel: cur === i, disabled })));
    return r;
  };
  const chips = (names: readonly string[], mask: number, onSet: (m: number) => void, disabled: boolean): HTMLElement => {
    const r = el('div', 'fb-row');
    names.forEach((n, i) => { if (n) r.append(mkBtn(n, () => onSet(mask ^ (1 << i)), { sel: !!(mask & (1 << i)), disabled })); });
    return r;
  };
  const select = (opts2: { value: string; label: string }[], cur: string, onPick: (v: string) => void): HTMLSelectElement => {
    const s = el('select');
    for (const o of opts2) { const op = el('option', undefined, o.label); op.value = o.value; s.append(op); }
    s.value = cur;
    s.addEventListener('change', () => onPick(s.value));
    return s;
  };

  const patch = (p: Partial<FactionPolicy>): void => say(host.act.setPolicy(p));

  // ----- tabs -----

  function renderFound(v: BoardView): void {
    body.append(el('p', undefined, 'Spend mats, food and water and bring a few gnomes who trust you.'));
    body.append(el('p', 'fb-sub', 'A faction gives you stores, a population cap, policies and orders. The sim runs the rest.'));
    const f = v.found;
    const card = el('div', 'fb-card');
    card.append(el('h3', undefined, 'Cost'));
    if (f) {
      const lines: [string, keyof typeof f.need][] = [['Mats', 'mats'], ['Food', 'food'], ['Water', 'water'], ['Followers', 'followers']];
      for (const [label, k] of lines) {
        const ok = f.have[k] >= f.need[k];
        const r = el('div', 'fb-row');
        r.append(el('span', ok ? 'fb-ok' : 'fb-bad', ok ? 'OK' : 'NO'), el('span', undefined, `${label}: ${f.have[k]} / ${f.need[k]}`));
        card.append(r);
      }
    }
    body.append(card);
    body.append(el('div', 'fb-sub', v.followerNames.length ? `Followers: ${v.followerNames.join(', ')}` : 'No followers yet.'));
    for (const r of f?.reasons ?? []) body.append(el('div', 'fb-bad', r));
    body.append(el('div', 'fb-row'));
    body.append(mkBtn('Found a faction', () => say(host.act.found()), { cls: 'fb-big', disabled: !f?.ok }));
  }

  function renderOverview(v: BoardView): void {
    const f = v.faction!, y = v.you!;
    const c = el('div', 'fb-card');
    c.append(el('h3', undefined, f.name));
    c.append(el('div', undefined, `Leader: ${f.leaderName}${f.youLead ? ' (you)' : ''}`));
    c.append(el('div', undefined, `Population: ${f.pop} / ${f.popCap ? f.popCap : 'no cap'}`));
    const ar = el('div', 'fb-row');
    ar.append(el('span', undefined, `Approval ${Math.round(f.approval)} (${approvalLabel(f.approval)})`), bar(f.approval, 100, false, 35));
    c.append(ar);
    c.append(el('div', 'fb-sub', 'Red line: 35, below it for a full day a Council member can call a Reckoning.'));
    if (f.lowApprovalHours > 0) c.append(el('div', 'fb-bad', `Approval has been low for ${Math.round(f.lowApprovalHours)} hours.`));
    c.append(el('div', undefined, `Stores: food ${f.food}, water ${f.water}, mats ${f.mats}`));
    c.append(el('div', undefined, `Sites held: ${f.sites.length ? f.sites.join(', ') : 'none'}`));
    c.append(el('div', undefined, `At war with: ${f.atWar.length ? f.atWar.join(', ') : 'nobody'}`));
    const offs = Object.entries(f.officers).map(([k, n]) => `${k}: ${n ?? 'none'}`).join('; ');
    if (offs) c.append(el('div', 'fb-sub', `Officers: ${offs}`));
    body.append(c);

    const me = el('div', 'fb-card');
    me.append(el('h3', undefined, `You: ${y.rankName}`));
    const sr = el('div', 'fb-row');
    sr.append(el('span', undefined, `Standing ${y.standing}`), bar(y.standing, 255, true));
    me.append(sr);
    me.append(el('div', 'fb-sub', `Loyal to you: ${y.loyalToYou}. Loyal to the leader: ${y.loyalToLeader}.`));
    const dep = el('div', 'fb-row');
    const items: [PayItem, string][] = [['food', 'food'], ['water', 'water'], ['mats', 'mats']];
    for (const [it, label] of items) dep.append(mkBtn(`Give 1 ${label} (${v.bag[it] ?? 0})`, () => say(host.act.deposit(it, 1)), { disabled: (v.bag[it] ?? 0) < 1 }));
    me.append(dep);
    body.append(me);

    const pol = el('div', 'fb-card');
    pol.append(el('h3', undefined, 'Rise or fall'));
    const addAct = (label: string, chk: { ok: boolean; reason: string }, fn: () => string, key: 'coup' | 'breakaway' | null): void => {
      const row = el('div');
      const pending = key !== null && confirm === key;
      const b = mkBtn(pending ? `Tap again to confirm: ${label}` : label, () => {
        if (key && confirm !== key) { confirm = key; render(); return; }
        confirm = null;
        say(fn());
      }, { disabled: !chk.ok, cls: key ? 'fb-warn' : '' });
      row.append(b);
      if (!chk.ok) row.append(el('div', 'fb-sub', chk.reason));
      pol.append(row);
    };
    addAct('Call Reckoning', y.canCallReckoning, () => host.act.callReckoning(), null);
    addAct('Attempt coup', y.canCoup, () => host.act.coup(), 'coup');
    addAct('Break away', y.canBreakaway, () => host.act.breakaway(), 'breakaway');
    pol.append(el('div', 'fb-sub', `Breakaway followers: ${y.canBreakaway.followers}`));
    body.append(pol);

    const pl = el('div', 'fb-card');
    pl.append(el('h3', undefined, 'Campaign pledge'));
    const pr = el('div', 'fb-row');
    pr.append(select(STANCES.map((n, i) => ({ value: String(i), label: `War: ${n}` })), String(pledgeStance), (val) => { pledgeStance = Number(val); }));
    pr.append(mkBtn('Pledge', () => say(host.act.pledge({ warStance: pledgeStance as 0 | 1 | 2 }))));
    pl.append(pr);
    pl.append(el('div', 'fb-sub', y.pledges.length ? `Your pledges: ${y.pledges.join('; ')}` : 'No pledges yet.'));
    body.append(pl);
  }

  function policyCard(v: BoardView, s: PolicySection): HTMLElement {
    const p = v.policy!;
    const lead = v.faction!.youLead;
    const isAuto = !!v.auto[s];
    const card = el('div', 'fb-card');
    const h = el('h3');
    h.append(el('span', undefined, SECTION_TITLES[s]));
    h.append(mkBtn('Auto', () => say(host.act.setAuto(s, !isAuto)), { sel: isAuto, disabled: !lead }));
    card.append(h);
    if (isAuto) { card.append(el('div', 'fb-sub', 'The kernel decides.')); return card; }
    const d = !lead;
    switch (s) {
      case 'size': {
        const r = el('div', 'fb-row');
        r.append(el('span', undefined, 'Cap'), stepper(p.popCap, p.popCap ? String(p.popCap * 4) : 'none', 1, 255, (n) => patch({ popCap: n }), d));
        card.append(r, choice(RECRUIT_MODES, p.recruitMode, (i) => patch({ recruitMode: i as 0 | 1 | 2 }), d));
        break;
      }
      case 'who':
        card.append(el('div', 'fb-sub', `Types: ${describeMask(p.archetypeMask, ARCHETYPES.slice(0, 4))}`),
          chips(ARCHETYPES.slice(0, 4), p.archetypeMask, (m) => patch({ archetypeMask: m }), d),
          el('div', 'fb-sub', `Skills: ${describeMask(p.skillMask, SKILL_BITS)}`),
          chips(SKILL_BITS, p.skillMask, (m) => patch({ skillMask: m }), d),
          el('div', 'fb-sub', `Folk: ${describeMask(p.folkMask, FOLK_BITS)}`),
          chips(FOLK_BITS, p.folkMask, (m) => patch({ folkMask: m }), d));
        break;
      case 'recruiting':
        card.append(choice(RECRUITERS, p.recruiter, (i) => patch({ recruiter: i as 0 | 1 | 2 }), d));
        break;
      case 'work':
        WORK_NAMES.forEach((n, i) => {
          const r = el('div', 'fb-row');
          r.append(el('span', undefined, n), stepper(p.work[i] ?? 0, p.work[i] ? String(p.work[i]) : 'auto', 32, 255, (val) => {
            const w = p.work.slice(); w[i] = val; patch({ work: w });
          }, d));
          card.append(r);
        });
        break;
      case 'rationing':
        card.append(choice(RATIONS, p.rationing, (i) => patch({ rationing: i as 0 | 1 | 2 }), d), el('div', 'fb-sub', 'Sourdraught'),
          choice(SERUMS, p.serumPolicy, (i) => patch({ serumPolicy: i as 0 | 1 | 2 }), d));
        break;
      case 'stance':
        card.append(choice(STANCES, p.warStance, (i) => patch({ warStance: i as 0 | 1 | 2 }), d));
        for (const rel of v.faction!.relations) {
          const r = el('div', 'fb-row');
          const lvl = LEVEL_NAMES[rel.level] ?? rel.levelName;
          r.append(el('span', undefined, `${rel.name}: ${lvl}${rel.atWar ? ' (war)' : ''}`), mkBtn('Improve', () => say(host.act.improveRelations(rel.slot)), { disabled: d || rel.level >= 3 }));
          card.append(r);
        }
        break;
      case 'expansion': {
        card.append(choice(EXPANSIONS, p.expansion, (i) => patch({ expansion: i as 0 | 1 | 2 }), d));
        const r = el('div', 'fb-row');
        const sel = select([{ value: '255', label: 'No target site' }, ...v.sites.map((st, i) => ({ value: String(i), label: st.name }))], String(p.targetSite), (val) => patch({ targetSite: Number(val) }));
        sel.disabled = d;
        r.append(sel);
        card.append(r);
        break;
      }
      case 'build': {
        const names = v.buildNames.length ? v.buildNames : DEFAULT_BUILD;
        for (let i = 0; i < 8; i++) {
          const r = el('div', 'fb-row');
          const sel = select([{ value: '255', label: 'empty' }, ...names.map((n, k) => ({ value: String(k), label: n }))], String(p.buildQueue[i] ?? 255), (val) => {
            const q = p.buildQueue.slice(); q[i] = Number(val); patch({ buildQueue: q });
          });
          sel.disabled = d;
          r.append(el('span', undefined, `${i + 1}.`), sel);
          card.append(r);
        }
        break;
      }
    }
    return card;
  }

  function renderPolicies(v: BoardView): void {
    if (!v.policy) { body.append(el('div', undefined, 'No policy available.')); return; }
    if (!v.faction!.youLead) body.append(el('div', 'fb-sub', 'Only the leader sets policy.'));
    for (const s of POLICY_SECTIONS) body.append(policyCard(v, s));
    void SECTION_BIT;
  }

  function sortedMembers(v: BoardView): MemberRow[] {
    return v.members.slice().sort((a, b) => b.rank - a.rank || b.standing - a.standing);
  }

  function renderPeople(v: BoardView): void {
    const lead = v.faction!.youLead;
    for (const m of sortedMembers(v)) {
      const row = el('div', 'fb-mem');
      const top = el('div', 'fb-row');
      top.append(el('b', undefined, m.name + (m.isYou ? ' (you)' : '')), el('span', 'fb-sub', `${m.archetype}, ${m.rankName}`));
      if (m.officerRole) top.append(el('span', 'fb-badge', m.officerRole));
      if (m.order) top.append(el('span', 'fb-badge fb-active', m.order));
      row.append(top);
      const sr = el('div', 'fb-row');
      sr.append(bar(m.standing, 255, true), el('span', 'fb-sub', `${m.standing}  loyal to ${m.loyalTo}`));
      row.append(sr);
      row.addEventListener('click', () => { expanded = expanded === m.uid ? -1 : m.uid; render(); });
      if (expanded === m.uid) {
        const ex = el('div', 'fb-row');
        ex.addEventListener('click', (e) => e.stopPropagation());
        const roles: ['recruit' | 'base' | 'trade' | 'squad', string][] = [['recruit', 'Recruit'], ['base', 'Base'], ['trade', 'Trade'], ['squad', 'Squad']];
        for (const [role, label] of roles) ex.append(mkBtn(`Appoint ${label}`, () => say(host.act.appoint(m.uid, role)), { disabled: !lead || m.isYou }));
        ex.append(mkBtn('Dismiss', () => say(host.act.appoint(m.uid, null)), { disabled: !lead || !m.officerRole }));
        const lab = el('label', 'fb-row');
        const cb = el('input');
        cb.type = 'checkbox';
        cb.style.width = '24px'; cb.style.height = '24px';
        cb.checked = squad.has(m.uid);
        cb.disabled = m.isYou;
        cb.addEventListener('change', () => { if (cb.checked) squad.add(m.uid); else squad.delete(m.uid); });
        lab.append(cb, el('span', undefined, 'In squad'));
        ex.append(lab);
        if (!lead) ex.append(el('div', 'fb-sub', 'Only the leader appoints officers.'));
        row.append(ex);
      }
      body.append(row);
    }
    if (!v.members.length) body.append(el('div', 'fb-sub', 'No members.'));
  }

  function renderOrders(v: BoardView): void {
    const card = el('div', 'fb-card');
    card.append(el('h3', undefined, 'New order'));
    const kinds = Object.keys(ORDER_LABELS).map(Number);
    const r1 = el('div', 'fb-row');
    r1.append(select(kinds.map((k) => ({ value: String(k), label: ORDER_LABELS[k] })), String(orderForm.kind), (val) => { orderForm.kind = Number(val); }));
    const targets = [{ value: 'here', label: 'Where I stand' }, ...v.sites.map((s, i) => ({ value: `s${i}`, label: `${s.name} (${s.owner})` }))];
    r1.append(select(targets, orderForm.target, (val) => { orderForm.target = val; }));
    card.append(r1);
    const r2 = el('div', 'fb-row');
    r2.append(select([
      { value: 'ticked', label: `Ticked members (${squad.size})` }, { value: 'guards', label: 'Best N guards' }, { value: 'best', label: 'Best N any' },
    ], orderForm.members, (val) => { orderForm.members = val as 'ticked' | 'guards' | 'best'; render(); }));
    if (orderForm.members !== 'ticked') r2.append(stepper(orderForm.n, String(orderForm.n), 1, 12, (n) => { orderForm.n = Math.max(1, n); render(); }, false));
    card.append(r2);
    const r3 = el('div', 'fb-row');
    r3.append(select([{ value: '360', label: 'Short' }, { value: '720', label: 'Normal' }, { value: '1440', label: 'Long' }], String(orderForm.duration), (val) => { orderForm.duration = Number(val); }));
    card.append(r3);
    card.append(mkBtn('Give order', () => {
      let tx = NaN, ty = NaN; // NaN = the host fills in the player's tile
      if (orderForm.target !== 'here') { const s = v.sites[Number(orderForm.target.slice(1))]; if (s) { tx = s.tileX; ty = s.tileY; } }
      const spec: OrderSpec = { kind: orderForm.kind, targetX: tx, targetY: ty, durationTicks: orderForm.duration };
      if (orderForm.members === 'ticked') spec.memberUids = [...squad];
      else spec.bestN = orderForm.members === 'guards' ? { n: orderForm.n, archetype: 2 } : { n: orderForm.n };
      say(host.act.giveOrder(spec));
    }, { cls: 'fb-big', disabled: !v.faction!.youLead && false }));
    body.append(card);
    body.append(el('h3', undefined, 'Orders'));
    for (const o of v.orders) {
      const r = el('div', 'fb-row');
      r.append(el('b', undefined, o.label), el('span', 'fb-sub', `${o.members} members`), el('span', `fb-badge fb-${o.status}`, o.status), mkBtn('Cancel', () => say(host.act.cancelOrder(o.slot)), { disabled: o.status !== 'active' }));
      body.append(r);
    }
    if (!v.orders.length) body.append(el('div', 'fb-sub', 'No orders. Members follow policy.'));
  }

  // ----- render -----

  function render(): void {
    if (!opened) return;
    const scroll = body.scrollTop;
    const v = host.view();
    body.textContent = '';
    tabs.textContent = '';
    titleText.textContent = v.hasFaction && v.faction ? v.faction.name : 'Found a faction';
    if (toast) body.append(el('div', 'fb-toast', toast));
    if (!v.hasFaction || !v.faction || !v.you) {
      renderFound(v);
    } else {
      for (const t of TABS) tabs.append(mkBtn(t.label, () => { tab = t.id; confirm = null; render(); body.scrollTop = 0; }, { cls: 'fb-tab', sel: tab === t.id }));
      if (tab === 'overview') renderOverview(v);
      else if (tab === 'policies') renderPolicies(v);
      else if (tab === 'people') renderPeople(v);
      else renderOrders(v);
    }
    body.scrollTop = scroll;
  }

  const open = (): void => {
    if (opened) return;
    opened = true;
    panel.classList.add('fb-open');
    fab.classList.add('fb-on');
    document.documentElement.dataset.gz3Board = 'open';
    document.dispatchEvent(new CustomEvent(PANEL_EVENT, { detail: 'board' }));
    render();
    timer = setInterval(() => {
      // Skip the tick while the player is mid-interaction with a select.
      const a = document.activeElement;
      if (a && panel.contains(a) && (a.tagName === 'SELECT' || a.tagName === 'INPUT')) return;
      render();
    }, 1000);
  };
  const close = (): void => {
    if (!opened) return;
    opened = false;
    confirm = null;
    panel.classList.remove('fb-open');
    fab.classList.remove('fb-on');
    delete document.documentElement.dataset.gz3Board;
    if (timer) { clearInterval(timer); timer = null; }
    opts?.onClose?.();
  };
  const toggle = (): void => { if (opened) close(); else open(); };

  fab.addEventListener('click', toggle);
  closeBtn.addEventListener('click', close);
  const onKey = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' || e.key === 'Escape') { if (opened) close(); return; }
    if ((e.code === 'KeyG' || e.key === 'g' || e.key === 'G') && !e.repeat && !isTypingTarget(e.target)) toggle();
  };
  window.addEventListener('keydown', onKey);

  return {
    open, close, toggle,
    isOpen: () => opened,
    refresh: render,
    dispose() {
      if (timer) { clearInterval(timer); timer = null; }
      window.removeEventListener('keydown', onKey);
      document.removeEventListener(PANEL_EVENT, onPanel);
      delete document.documentElement.dataset.gz3Board;
      root.remove();
      opened = false;
    },
  };
}
