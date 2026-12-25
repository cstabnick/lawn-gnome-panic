// Talk panel (E10.2): conversation with an NPC (encounter, gifts, recruit offers, goblin relation read) and the
// floating "Talk" touch button. One container (#gz3-talk) appended to the shared #ui element; #ui is never restyled.
import type { TalkHost, TalkView } from './societyHost';
import type { Offer, PayItem } from '../game/society';
import { ARCHETYPES } from '../game/society';
import { SOCIETY } from '../config';
import { GREETINGS, GOBLIN_GREETINGS, REPLIES, GOBLIN_REPLIES, type ReplyEvent, type TrustBand } from './talkLines';

/** Document-level event shared with the faction board: opening one panel closes the other. */
export const PANEL_EVENT = 'gz3-panel';

export interface TalkPanel {
  /** Opens the panel for the NPC with this uid (no-op if host.view(uid) is null). */
  open(uid: number): void;
  close(): void;
  isOpen(): boolean;
  /** Re-reads the host view (call after the bag changes). */
  refresh(): void;
  /** Shows (name given) or hides (null) the floating "Talk" touch button; a tap or click calls opts.onTalk(uid). */
  setNearby(uid: number | null, name?: string): void;
  dispose(): void;
}

// ---- Pure helpers ----------------------------------------------------------------------------------------------

export function trustLabel(trust: number): string {
  if (trust < 20) return 'Wary';
  if (trust < 40) return 'Civil';
  if (trust < 60) return 'Warm';
  return 'Devoted';
}

export function trustBand(trust: number): TrustBand {
  return trust < 20 ? 'low' : trust < 50 ? 'mid' : 'high';
}

export function offerLabel(offer: Offer): string {
  switch (offer) {
    case 'food': return 'Offer food';
    case 'safety': return 'Offer safety';
    case 'gear': return 'Offer gear';
    case 'role': return 'Offer a role';
  }
}

export function bagSummary(bag: Record<PayItem, number>): string {
  return `Food ${bag.food}, Water ${bag.water}, Mats ${bag.mats}, Meds ${bag.meds}`;
}

/** Deterministic non-negative integer hash (no Math.random). */
function hash(n: number): number {
  let h = (Math.floor(n) | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function pick(list: readonly string[], salt: number): string {
  return list[hash(salt) % list.length];
}

export function greeting(view: TalkView, salt: number): string {
  const band = trustBand(view.trust);
  if (view.folk === 1) return pick(GOBLIN_GREETINGS[band], salt);
  const i = ARCHETYPES.indexOf(view.archetype as (typeof ARCHETYPES)[number]);
  const row = GREETINGS[i < 0 ? 0 : i];
  return pick(row[band], salt);
}

export function reply(view: TalkView, event: ReplyEvent, salt: number): string {
  const band = trustBand(view.trust);
  const table = view.folk === 1 ? GOBLIN_REPLIES : REPLIES;
  return pick(table[event][band], salt + event.length * 7);
}

const GOBLIN_STEPS = ['Hostile', 'Truce', 'Neutral', 'Friendly'];
const BAG_ITEMS: { item: PayItem; label: string }[] = [
  { item: 'food', label: 'Food' }, { item: 'water', label: 'Water' }, { item: 'mats', label: 'Mats' }, { item: 'meds', label: 'Meds' },
];
const OFFERS: Offer[] = ['food', 'safety', 'gear', 'role'];

// ---- DOM -------------------------------------------------------------------------------------------------------

const CSS = `
#gz3-talk{position:fixed;inset:0;pointer-events:none;z-index:9;font:500 14px ui-sans-serif,system-ui,sans-serif;color:#f4efe0;}
#gz3-talk *{box-sizing:border-box;}
#gz3-talk .gz3-t-card{display:none;position:absolute;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(440px,calc(100vw - 16px));max-height:calc(100vh - 24px - env(safe-area-inset-bottom,0px) - env(safe-area-inset-top,0px));overflow-y:auto;padding:12px 14px;border-radius:14px;background:rgba(26,32,20,.94);border:1px solid rgba(255,255,255,.25);pointer-events:auto;}
@media (max-width:600px){#gz3-talk .gz3-t-card{left:0;right:0;bottom:0;transform:none;width:100%;border-radius:16px 16px 0 0;padding:12px 14px calc(12px + env(safe-area-inset-bottom,0px));padding-left:calc(14px + env(safe-area-inset-left,0px));padding-right:calc(14px + env(safe-area-inset-right,0px));max-height:80vh;}}
#gz3-talk .gz3-t-name{font-weight:700;font-size:17px;}
#gz3-talk .gz3-t-sub{opacity:.8;font-size:12px;margin-top:2px;}
#gz3-talk .gz3-t-bar{position:relative;height:10px;border-radius:5px;background:rgba(255,255,255,.15);margin:8px 0 2px;}
#gz3-talk .gz3-t-fill{height:100%;border-radius:5px;background:#ffd54a;transition:width .5s ease;}
#gz3-talk .gz3-t-mark{position:absolute;top:-3px;width:2px;height:16px;background:#fff;}
#gz3-talk .gz3-t-mood{font-size:12px;opacity:.85;}
#gz3-talk .gz3-t-say{margin:10px 0 6px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.08);font-style:italic;min-height:20px;}
#gz3-talk .gz3-t-msg{margin:4px 0;font-size:13px;color:#ffe9a0;min-height:16px;}
#gz3-talk .gz3-t-h{margin:10px 0 4px;font-size:11px;letter-spacing:1px;text-transform:uppercase;opacity:.7;}
#gz3-talk .gz3-t-row{display:flex;flex-wrap:wrap;gap:6px;}
#gz3-talk button{min-height:44px;min-width:44px;padding:6px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.4);background:rgba(60,76,44,.9);color:#fff;font:600 13px ui-sans-serif,system-ui,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;}
#gz3-talk button:disabled{opacity:.4;cursor:default;}
#gz3-talk button:focus-visible{outline:2px solid #ffd54a;outline-offset:2px;}
#gz3-talk button.gz3-t-want{border-color:#ffd54a;}
#gz3-talk button.gz3-t-bad{background:rgba(110,40,30,.9);}
#gz3-talk .gz3-t-ladder{display:flex;gap:4px;margin:4px 0;}
#gz3-talk .gz3-t-step{flex:1;text-align:center;padding:6px 2px;border-radius:6px;background:rgba(255,255,255,.1);font-size:11px;}
#gz3-talk .gz3-t-step.gz3-t-on{background:#ffd54a;color:#1a1a10;font-weight:700;}
#gz3-talk .gz3-t-note{font-size:12px;opacity:.85;margin-top:4px;}
#gz3-talk .gz3-t-close{margin-top:10px;width:100%;}
#gz3-talk .gz3-t-near{display:none;position:absolute;right:calc(152px + env(safe-area-inset-right,0px));bottom:calc(160px + env(safe-area-inset-bottom,0px));width:56px;height:56px;border-radius:50%;padding:0;background:rgba(255,213,74,.9);color:#1a1a10;border:2px solid #fff;pointer-events:auto;}
#gz3-talk .gz3-t-cap{display:none;position:absolute;right:calc(152px + env(safe-area-inset-right,0px));bottom:calc(220px + env(safe-area-inset-bottom,0px));max-width:min(60vw,220px);padding:4px 8px;border-radius:8px;background:rgba(20,28,16,.75);font-size:12px;text-align:right;text-shadow:0 1px 3px rgba(0,0,0,.9);}
`;

export function createTalk(ui: HTMLElement, host: TalkHost, opts?: { onClose?: () => void; onTalk?: (uid: number) => void }): TalkPanel {
  let openUid: number | null = null;
  let nearUid: number | null = null;
  let nearName = '';
  let salt = 1;
  let say = '';
  let msg = '';
  let chosen = false;
  let lastTrustBand: TrustBand | null = null;
  let joinTimer: ReturnType<typeof setTimeout> | null = null;

  const root = document.createElement('div');
  root.id = 'gz3-talk';
  const style = document.createElement('style');
  style.textContent = CSS;
  const card = document.createElement('div');
  card.className = 'gz3-t-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Conversation');
  const nearBtn = document.createElement('button');
  nearBtn.type = 'button';
  nearBtn.className = 'gz3-t-near';
  nearBtn.textContent = 'Talk';
  nearBtn.setAttribute('aria-label', 'Talk');
  const cap = document.createElement('div');
  cap.className = 'gz3-t-cap';
  root.append(style, card, nearBtn, cap);
  ui.append(root);

  // Panel coordination (gz3-panel): when the faction board opens, this panel closes.
  const onPanel = (e: Event): void => {
    if ((e as CustomEvent).detail === 'board' && openUid !== null) closeNow();
  };
  document.addEventListener(PANEL_EVENT, onPanel);

  const fine = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer:fine)').matches;

  const paintNear = (): void => {
    const show = nearUid !== null && openUid === null;
    nearBtn.style.display = show ? 'block' : 'none';
    cap.style.display = show ? 'block' : 'none';
    if (show) cap.textContent = fine() ? `T: talk to ${nearName}` : `Talk to ${nearName}`;
  };

  const mk = (label: string, onClick: () => void, o?: { disabled?: boolean; cls?: string }): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (o?.disabled) b.disabled = true;
    if (o?.cls) b.className = o.cls;
    b.addEventListener('click', onClick);
    return b;
  };
  const el = (cls: string, text?: string): HTMLDivElement => {
    const d = document.createElement('div');
    d.className = cls;
    if (text !== undefined) d.textContent = text;
    return d;
  };

  const closeNow = (): void => {
    if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
    if (openUid === null) return;
    openUid = null;
    card.style.display = 'none';
    paintNear();
    opts?.onClose?.();
  };

  const paint = (): void => {
    if (openUid === null) return;
    const uid = openUid;
    const v = host.view(uid);
    if (!v) { closeNow(); return; }
    const band = trustBand(v.trust);
    if (lastTrustBand !== null && band !== lastTrustBand) chosen = false;
    lastTrustBand = band;
    card.replaceChildren();
    const act = host.act(uid);
    const after = (m: string, ev: ReplyEvent, text?: string): void => {
      salt++;
      msg = m;
      const nv = host.view(uid);
      if (!nv) { closeNow(); return; }
      say = text ?? reply(nv, ev, salt);
      paint();
    };

    card.append(el('gz3-t-name', v.name));
    const sub = `${v.archetype}${v.folk === 1 ? ' (goblin)' : ''} - ${v.factionName ?? 'no faction'}${v.sameFaction ? ' (yours)' : ''}`;
    card.append(el('gz3-t-sub', sub));
    const bar = el('gz3-t-bar');
    const fill = el('gz3-t-fill');
    fill.style.width = `${Math.max(0, Math.min(100, v.trust))}%`;
    const mark = el('gz3-t-mark');
    mark.style.left = `${SOCIETY.recruitTrust}%`;
    mark.title = 'Recruit threshold';
    bar.append(fill, mark);
    card.append(bar);
    card.append(el('gz3-t-mood', `${trustLabel(v.trust)} (${Math.round(v.trust)}/100, recruit at ${SOCIETY.recruitTrust}) - ${v.mood} - ${v.rankName}`));
    card.append(el('gz3-t-say', `"${say}"`));
    const msgEl = el('gz3-t-msg', msg);
    msgEl.setAttribute('role', 'status');
    card.append(msgEl);

    card.append(el('gz3-t-h', 'Greet'));
    const g = el('gz3-t-row');
    g.append(
      mk('Cooperate', () => { const r = act.encounter('cooperate'); chosen = true; after(r.message, 'cooperate'); }, { disabled: chosen }),
      mk('Betray', () => { const r = act.encounter('betray'); chosen = true; after(r.message, 'betray'); }, { disabled: chosen, cls: 'gz3-t-bad' }),
    );
    card.append(g);

    card.append(el('gz3-t-h', `Gifts (${bagSummary(v.bag)})`));
    const gr = el('gz3-t-row');
    for (const b of BAG_ITEMS) {
      gr.append(mk(`${b.label} (${v.bag[b.item]})`, () => { const r = act.give(b.item); after(r.message, 'gift'); }, { disabled: v.bag[b.item] <= 0 }));
    }
    card.append(gr);

    card.append(el('gz3-t-h', 'Offers'));
    const or = el('gz3-t-row');
    for (const o of OFFERS) {
      const label = offerLabel(o) + (v.values === o ? ' (they would like this)' : '');
      or.append(mk(label, () => {
        const r = act.offer(o);
        if (r.joined) {
          msg = r.message;
          say = reply(v, 'offer-yes', ++salt);
          paint();
          if (joinTimer) clearTimeout(joinTimer);
          joinTimer = setTimeout(() => { joinTimer = null; closeNow(); }, 1500);
        } else {
          after(r.message, 'offer-no');
        }
      }, { disabled: !v.canRecruit, cls: v.values === o ? 'gz3-t-want' : '' }));
    }
    card.append(or);
    if (!v.canRecruit && v.recruitNote) card.append(el('gz3-t-note', v.recruitNote));

    if (v.goblinRelation) {
      card.append(el('gz3-t-h', 'Goblin relations'));
      const lad = el('gz3-t-ladder');
      GOBLIN_STEPS.forEach((s, i) => lad.append(el('gz3-t-step' + (i === v.goblinRelation!.level ? ' gz3-t-on' : ''), s)));
      card.append(lad);
      card.append(el('gz3-t-note', `Standing: ${v.goblinRelation.levelName}. Goblins listen only after a truce.`));
    }

    const c = mk('Close', closeNow, { cls: 'gz3-t-close' });
    card.append(c);
    card.style.display = 'block';
  };

  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && openUid !== null) { e.preventDefault(); closeNow(); }
  };
  window.addEventListener('keydown', onKey);
  nearBtn.addEventListener('click', () => { if (nearUid !== null) opts?.onTalk?.(nearUid); });

  return {
    open(uid) {
      const v = host.view(uid);
      if (!v) return;
      if (joinTimer) { clearTimeout(joinTimer); joinTimer = null; }
      openUid = uid;
      chosen = false;
      lastTrustBand = null;
      msg = '';
      salt = uid * 31 + 1;
      say = greeting(v, salt);
      paintNear();
      paint();
      document.dispatchEvent(new CustomEvent(PANEL_EVENT, { detail: 'talk' }));
    },
    close: closeNow,
    isOpen: () => openUid !== null,
    refresh() { paint(); },
    setNearby(uid, name) {
      nearUid = uid;
      nearName = name ?? '';
      paintNear();
    },
    dispose() {
      if (joinTimer) clearTimeout(joinTimer);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener(PANEL_EVENT, onPanel);
      root.remove();
    },
  };
}
