// The arsenal panel: equip, craft and fit attachments. Its own toggle button (and Q on a keyboard) opens it.
// One container (#gz3-arsenal) is appended to the shared #ui element; #ui itself is never restyled. The layer is
// click-through: only the button, the panel and its controls take pointer events.
import { prefabIconElement } from '@lawn/prefabs';
import { equip, craftWeapon, craftAttachment, fit, unfit, type Arsenal } from '../game/arsenal';
import { ATTACHMENTS, WEAPONS } from '../combat/catalog';
import { attachProblem } from '../combat/resolve';
import { ATTACHMENT_IDS, WEAPON_IDS, type AttachSlot, type Cost } from '../combat/types';

export interface ArsenalPanelOpts {
  /** The live arsenal (the panel edits it in place, then calls onChange). */
  get(): Arsenal;
  /** After any change (equip, craft, fit, unfit): the game re-mounts the weapon and saves. */
  onChange(): void;
  /** Take the cost from the player's bag; false when they cannot afford it (nothing taken). */
  pay(c: Cost): boolean;
  /** What the player carries now. */
  have(): { mats: number; gear: number };
  /** The panel opened or closed (the game switches input to/from menu mode). */
  onOpenChange?(open: boolean): void;
}

export interface ArsenalPanel {
  open(): void;
  close(): void;
  toggle(): void;
  isOpen(): boolean;
  /** Redraw (e.g. after the bag changed). */
  refresh(): void;
  /** Show or hide the toggle button (hidden while dead, choosing or driving). */
  setButtonVisible(v: boolean): void;
  dispose(): void;
}

const TOAST_MS = 2500;
const SLOT_LABEL: Record<AttachSlot, string> = { head: 'Head', grip: 'Grip', charm: 'Charm' };

const CSS = `
#gz3-arsenal{position:fixed;inset:0;pointer-events:none;z-index:8;font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.8);}
#gz3-arsenal button{font:inherit;color:inherit;pointer-events:auto;cursor:pointer;touch-action:manipulation;}
#gz3-arsenal .gz3-ars-btn{position:absolute;right:calc(68px + env(safe-area-inset-right,0px));top:calc(110px + env(safe-area-inset-top,0px));width:48px;height:48px;min-width:48px;min-height:48px;border-radius:50%;border:2px solid rgba(255,255,255,.7);background:rgba(40,52,30,.85);display:flex;align-items:center;justify-content:center;font-size:12px;padding:0;}
#gz3-arsenal .gz3-ars-btn.gz3-ars-hidden{display:none;}
#gz3-arsenal .gz3-ars-btn:focus-visible,#gz3-arsenal button:focus-visible{outline:2px solid #ffd54a;outline-offset:2px;}
#gz3-arsenal .gz3-ars-panel{position:absolute;right:calc(12px + env(safe-area-inset-right,0px));top:calc(166px + env(safe-area-inset-top,0px));width:300px;max-height:60vh;overflow-y:auto;box-sizing:border-box;padding:10px;border-radius:12px;background:rgba(20,28,16,.92);border:1px solid rgba(255,255,255,.25);display:none;flex-direction:column;gap:8px;}
#gz3-arsenal .gz3-ars-panel.gz3-open{display:flex;}
#gz3-arsenal .gz3-ars-head{display:flex;align-items:center;justify-content:space-between;min-height:44px;font-size:15px;}
#gz3-arsenal .gz3-ars-close{min-width:44px;min-height:44px;border:none;border-radius:8px;background:rgba(255,255,255,.12);}
#gz3-arsenal .gz3-ars-sec{display:flex;flex-direction:column;gap:4px;}
#gz3-arsenal .gz3-ars-sec-title{font-size:12px;text-transform:uppercase;letter-spacing:.06em;opacity:.75;min-height:24px;line-height:24px;}
#gz3-arsenal .gz3-ars-row{display:flex;align-items:center;gap:8px;min-height:44px;}
#gz3-arsenal .gz3-ars-icon{width:32px;height:32px;flex:0 0 32px;display:flex;align-items:center;justify-content:center;}
#gz3-arsenal .gz3-ars-icon img{width:32px;height:32px;object-fit:contain;}
#gz3-arsenal .gz3-ars-text{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;}
#gz3-arsenal .gz3-ars-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#gz3-arsenal .gz3-ars-about{font-size:11px;font-weight:500;opacity:.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#gz3-arsenal .gz3-ars-cost{font-size:11px;font-weight:500;opacity:.85;}
#gz3-arsenal .gz3-ars-note{font-size:11px;font-weight:500;opacity:.6;}
#gz3-arsenal .gz3-ars-tag{font-size:12px;opacity:.85;white-space:nowrap;}
#gz3-arsenal .gz3-ars-act{min-width:64px;min-height:44px;padding:0 8px;border:none;border-radius:8px;background:#5a7a3a;}
#gz3-arsenal .gz3-ars-act:disabled{background:rgba(255,255,255,.14);opacity:.6;cursor:default;}
#gz3-arsenal .gz3-ars-sockets{display:flex;flex-direction:column;gap:4px;margin:0 0 4px 40px;}
#gz3-arsenal .gz3-ars-chip{display:flex;align-items:center;gap:6px;min-height:44px;padding:0 4px 0 8px;border-radius:8px;background:rgba(255,255,255,.08);}
#gz3-arsenal .gz3-ars-chip-x{min-width:44px;min-height:44px;border:none;border-radius:8px;background:rgba(255,255,255,.12);}
#gz3-arsenal .gz3-ars-msg{display:none;font-weight:500;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.6);}
#gz3-arsenal .gz3-ars-msg.gz3-show{display:block;}
@media (max-width:600px){
  #gz3-arsenal .gz3-ars-panel{left:0;right:0;top:auto;bottom:0;width:auto;max-height:70vh;border-radius:14px 14px 0 0;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px));}
  #gz3-arsenal .gz3-ars-btn{right:calc(68px + env(safe-area-inset-right,0px));}
}
`;

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function el(tag: string, cls?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconEl(prefab: string | null | undefined, fallback: string, px: number): HTMLElement {
  const wrap = el('span', 'gz3-ars-icon');
  try {
    wrap.append(prefabIconElement(prefab ?? undefined, fallback, px));
  } catch {
    wrap.textContent = fallback;
  }
  return wrap;
}

function costText(c: Cost | undefined): string {
  if (!c) return 'free';
  const parts: string[] = [];
  if (c.mats) parts.push(`${c.mats} scrap`);
  if (c.gear) parts.push(`${c.gear} gear`);
  return parts.length > 0 ? parts.join(', ') : 'free';
}

function affordable(c: Cost | undefined, have: { mats: number; gear: number }): boolean {
  if (!c) return true;
  return (c.mats ?? 0) <= have.mats && (c.gear ?? 0) <= have.gear;
}

export function createArsenalPanel(ui: HTMLElement, opts: ArsenalPanelOpts): ArsenalPanel {
  const root = document.createElement('div');
  root.id = 'gz3-arsenal';
  const style = document.createElement('style');
  style.textContent = CSS;
  root.append(style);

  const bag = document.createElement('button');
  bag.type = 'button';
  bag.className = 'gz3-ars-btn';
  bag.setAttribute('aria-label', 'Weapons');
  bag.setAttribute('aria-expanded', 'false');

  const panel = el('div', 'gz3-ars-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Weapons');

  const head = el('div', 'gz3-ars-head');
  const title = el('span', '', 'Weapons');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'gz3-ars-close';
  close.textContent = 'Close';
  close.setAttribute('aria-label', 'Close weapons');
  head.append(title, close);

  const body = el('div', 'gz3-ars-body');
  const msg = el('div', 'gz3-ars-msg');
  msg.setAttribute('role', 'status');
  panel.append(head, body, msg);

  root.append(bag, panel);
  ui.append(root);

  let open = false;
  let visible = true;
  let msgTimer: ReturnType<typeof setTimeout> | null = null;

  function setMessage(text: string): void {
    msg.textContent = text;
    msg.classList.add('gz3-show');
    if (msgTimer !== null) clearTimeout(msgTimer);
    msgTimer = setTimeout(() => {
      msg.classList.remove('gz3-show');
      msgTimer = null;
    }, TOAST_MS);
  }

  function paintButton(): void {
    const a = opts.get();
    const def = WEAPONS[a.equipped];
    bag.replaceChildren(iconEl(def.prefab, '✊', 28));
  }

  /** After an action: on an error show it, otherwise tell the game and redraw. */
  function after(error: string | null): void {
    if (error) {
      setMessage(error);
      refresh();
      return;
    }
    opts.onChange();
    refresh();
  }

  function section(titleText: string): HTMLElement {
    const sec = el('div', 'gz3-ars-sec');
    sec.append(el('div', 'gz3-ars-sec-title', titleText));
    return sec;
  }

  function button(text: string, cls: string, label: string, onClick: () => void, disabled = false): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    b.setAttribute('aria-label', label);
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
  }

  function renderWeapons(a: Arsenal): HTMLElement {
    const sec = section('Weapons');
    for (const id of a.owned) {
      const def = WEAPONS[id];
      const isEquipped = id === a.equipped;
      const row = el('div', 'gz3-ars-row');
      const text = el('div', 'gz3-ars-text');
      const name = el('span', 'gz3-ars-name', def.name);
      name.title = def.about;
      text.append(name);
      row.append(iconEl(def.prefab, '✊', 32), text);
      if (isEquipped) {
        row.append(el('span', 'gz3-ars-tag', 'Equipped'));
      } else {
        row.append(button('Equip', 'gz3-ars-act', `Equip ${def.name}`, () => {
          after(equip(a, id) ? null : `Cannot equip ${def.name}`);
        }));
      }
      sec.append(row);

      if (isEquipped) {
        const sockets = el('div', 'gz3-ars-sockets');
        const fitted = a.fitted[id] ?? [];
        for (const slot of def.sockets) {
          const attId = fitted.find((x) => ATTACHMENTS[x]?.slot === slot);
          const chip = el('div', 'gz3-ars-chip');
          if (attId) {
            const attName = ATTACHMENTS[attId].name;
            chip.append(
              el('span', 'gz3-ars-text', `${SLOT_LABEL[slot]}: ${attName}`),
              button('x', 'gz3-ars-chip-x', `Remove ${attName}`, () => {
                after(unfit(a, id, attId) ? null : `Cannot remove ${attName}`);
              }),
            );
          } else {
            chip.append(el('span', 'gz3-ars-text', `${SLOT_LABEL[slot]}: empty`));
          }
          sockets.append(chip);
        }
        sec.append(sockets);
      }
    }
    return sec;
  }

  function renderWeaponWorkbench(a: Arsenal): HTMLElement {
    const sec = section('Workbench: weapons');
    const have = opts.have();
    for (const id of WEAPON_IDS) {
      const def = WEAPONS[id];
      if (!def.recipe || a.owned.includes(id)) continue;
      const row = el('div', 'gz3-ars-row');
      const text = el('div', 'gz3-ars-text');
      const name = el('span', 'gz3-ars-name', def.name);
      const about = el('span', 'gz3-ars-about', def.about);
      const cost = el('span', 'gz3-ars-cost', costText(def.recipe));
      text.append(name, about, cost);
      row.append(
        iconEl(def.prefab, '✊', 32),
        text,
        button('Make', 'gz3-ars-act', `Make ${def.name}`, () => {
          after(craftWeapon(a, id, opts.pay));
        }, !affordable(def.recipe, have)),
      );
      sec.append(row);
    }
    return sec;
  }

  function renderAttachmentWorkbench(a: Arsenal): HTMLElement {
    const sec = section('Workbench: attachments');
    const have = opts.have();
    const equippedId = a.equipped;
    const fittedNow = a.fitted[equippedId] ?? [];
    for (const id of ATTACHMENT_IDS) {
      const def = ATTACHMENTS[id];
      const spares = a.spare.filter((x) => x === id).length;
      const problem = attachProblem(equippedId, fittedNow, id);
      const row = el('div', 'gz3-ars-row');
      const text = el('div', 'gz3-ars-text');
      const name = el('span', 'gz3-ars-name', def.name);
      const about = el('span', 'gz3-ars-about', def.about);
      const cost = el('span', 'gz3-ars-cost', `${costText(def.recipe)} · ${SLOT_LABEL[def.slot]} · spare ${spares}`);
      text.append(name, about, cost);
      if (spares > 0 && problem) text.append(el('span', 'gz3-ars-note', problem));
      const fitOk = spares > 0 && problem === null;
      const fitBtn = button('Fit', 'gz3-ars-act', `Fit ${def.name}`, () => {
        after(fit(a, equippedId, id));
      }, !fitOk);
      if (problem) fitBtn.title = problem;
      row.append(
        iconEl(def.prefab, '◇', 32),
        text,
        button('Make', 'gz3-ars-act', `Make ${def.name}`, () => {
          after(craftAttachment(a, id, opts.pay));
        }, !affordable(def.recipe, have)),
        fitBtn,
      );
      sec.append(row);
    }
    return sec;
  }

  function refresh(): void {
    paintButton();
    if (!open) return;
    const a = opts.get();
    body.replaceChildren(renderWeapons(a), renderWeaponWorkbench(a), renderAttachmentWorkbench(a));
  }

  function setOpen(v: boolean): void {
    if (v === open) return;
    open = v;
    panel.classList.toggle('gz3-open', v);
    bag.setAttribute('aria-expanded', v ? 'true' : 'false');
    if (v) refresh();
    opts.onOpenChange?.(v);
  }

  function toggle(): void {
    if (!open && !visible) return;
    setOpen(!open);
  }

  bag.addEventListener('click', toggle);
  close.addEventListener('click', () => setOpen(false));

  function onKey(e: KeyboardEvent): void {
    if (isTyping(e.target)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyQ' || e.key === 'q' || e.key === 'Q') {
      if (!visible && !open) return;
      toggle();
      return;
    }
    if (e.key === 'Escape' && open) setOpen(false);
  }
  window.addEventListener('keydown', onKey);

  paintButton();

  return {
    open: () => { if (visible) setOpen(true); },
    close: () => setOpen(false),
    toggle,
    isOpen: () => open,
    refresh,
    setButtonVisible(v: boolean): void {
      visible = v;
      bag.classList.toggle('gz3-ars-hidden', !v);
      if (!v) setOpen(false);
    },
    dispose(): void {
      window.removeEventListener('keydown', onKey);
      if (msgTimer !== null) clearTimeout(msgTimer);
      root.remove();
    },
  };
}
