// The Ammu-Gnation shop sheet: pick a weapon, browse its mod slots, see the stats change, test-fire, then Buy & Fit.
// Full-screen like the Pay 'n' Glaze sheet (reuses its CSS and widgets from glazeUi.ts). Reads and writes gunModStore.ts.
import { prefabIconElement } from '@lawn/prefabs';
import { BRANDS } from '../worldBuild/brands';
import { GUNS, GUN_ORDER } from '../config';
import { AMMU_THEME, ammuSheetCss } from './gunShopTheme';
import {
  AIM, MOD_SLOTS, SLOT_ICONS, SLOT_NAMES, getMod, loadoutCost, loadoutIds, moddedGun, modsFor, slotsFor,
  type GunLoadout, type ModdedGun, type ModSlot,
} from './gunMods';
import { buyMods, fitLoadout, fittedLoadout, ownedMods } from './gunModStore';
import { ammuPurchase, quipFor, quipToast } from '../shops/quips';
import { staffOf } from '../shops/staff';
import type { ShopId } from '../shops/types';
import type { GunKind, Hud, Sfx } from '../types';

export interface GunFit {
  gun: GunKind;
  /** Mod ids bought by this order (empty when only re-fitting owned mods). */
  bought: string[];
  /** Acorns this order cost. */
  spent: number;
  /** What is fitted on the gun now. */
  loadout: GunLoadout;
}

export interface GunShopDeps {
  acorns(): number;
  /** Take Acorns from the wallet; false when the player cannot pay. */
  spend(amount: number, reason: string): boolean;
  play(sfx: Sfx): void;
  /** Show this gun wearing these mods on the display (called on open and after every change in the sheet). */
  preview(gun: GunKind, loadout: GunLoadout): void;
  /** Play one shot of this gun as these mods would make it sound. */
  testFire(gun: GunKind, loadout: GunLoadout): void;
  /** An order went through: the wallet was charged and gunModStore saved (buyMods + fitLoadout). */
  onFit(info: GunFit): void;
  /** The sheet closed (Done, the close button or Escape). */
  onClose(): void;
}

/** One sheet instance's look and pricing. Ammu-Gnation (gunStore.ts) uses the defaults; the Pocket Kit (gunModKit.ts) its own. */
export interface GunShopOptions {
  /** The root element id; the stylesheet is scoped under it (default 'gta-ammu'). Two instances need two ids. */
  rootId?: string;
  /** Sheet title (default 'Ammu-Gnation'). */
  title?: string;
  /** Line under the title (default the Ammu-Gnation brand slogan). */
  slogan?: string;
  /** Acorns added to an order that buys at least one mod (default 0). Re-fitting owned mods never pays it. */
  orderFee?: number;
  /** The price-line name of that fee, e.g. 'Pigeon-Drop delivery'. */
  feeLabel?: string;
  /** The shop whose staff quip on a purchase or a declined one (W4-8). Absent = the plain toasts (the Pocket Kit). */
  quipShop?: ShopId;
}

export interface GunShop {
  /** Open on a weapon (its tab selected, its fitted loadout as the draft). */
  open(gun: GunKind): void;
  /** Close without buying: the draft is dropped. Calls deps.onClose. */
  close(): void;
  isOpen(): boolean;
}

const DEFAULT_ROOT_ID = 'gta-ammu';

function injectStyle(rootId: string): void {
  const styleId = `${rootId}-style`;
  if (document.getElementById(styleId)) return;
  const style = document.createElement('style');
  style.id = styleId;
  style.textContent = ammuSheetCss(rootId);
  document.head.appendChild(style);
}

const SOUND_NAMES: Record<string, string> = {
  stock: 'Stock', suppressed: 'Suppressed', heavy: 'Heavy', kazoo: 'Kazoo', squeak: 'Squeaky duck',
};

interface StatRow {
  label: string;
  /** The number an arrow compares; null = no arrow (the row is text only). */
  val: ((m: ModdedGun) => number) | null;
  text(m: ModdedGun): string;
  /** True when a bigger number is better (else smaller is better). */
  upBetter: boolean;
}

const STAT_ROWS: readonly StatRow[] = [
  { label: 'Damage', val: (m) => m.damage, text: (m) => `x${m.damage.toFixed(2)}`, upBetter: true },
  { label: 'Fire rate', val: (m) => m.rate, text: (m) => `${m.rate.toFixed(1)}/s`, upBetter: true },
  { label: 'Accuracy', val: (m) => m.spread, text: (m) => `±${(m.spread * 57.3).toFixed(2)}°`, upBetter: false },
  { label: 'Range', val: (m) => m.range, text: (m) => `${Math.round(m.range)} m`, upBetter: true },
  { label: 'Magazine', val: (m) => m.mag, text: (m) => `${m.mag}`, upBetter: true },
  { label: 'Reload', val: (m) => m.reload, text: (m) => `${m.reload.toFixed(2)} s`, upBetter: false },
  { label: 'Recoil', val: (m) => m.recoil, text: (m) => m.recoil.toFixed(3), upBetter: false },
  { label: 'Aim zoom', val: (m) => AIM.zoom * m.zoom, text: (m) => `x${(AIM.zoom * m.zoom).toFixed(1)}`, upBetter: true },
  { label: 'Sound', val: null, text: (m) => SOUND_NAMES[m.sound] ?? m.sound, upBetter: true },
];

/** The thumbnail on a mod card: its prefab, or a colour chip for a finish. Null for Stock. */
function thumbFor(id: string, slot: ModSlot): HTMLElement | null {
  if (id === 'none') return null;
  const mod = getMod(id);
  if (!mod) return null;
  if (mod.prefab) return prefabIconElement(mod.prefab, SLOT_ICONS[slot], 40);
  if (mod.finish) {
    const chip = document.createElement('span');
    chip.style.cssText = `display:inline-block;width:40px;height:40px;border-radius:2px;background:#${mod.finish.color.toString(16).padStart(6, '0')};`;
    return chip;
  }
  return null;
}

export function createGunShop(ui: HTMLElement, hud: Hud, deps: GunShopDeps, opts: GunShopOptions = {}): GunShop {
  const rootId = opts.rootId ?? DEFAULT_ROOT_ID;
  const shopName = opts.title ?? 'Ammu-Gnation';
  const fee = Math.max(0, opts.orderFee ?? 0);
  injectStyle(rootId);
  /** What an order costs: the new mods plus the fee when it buys anything. */
  const orderCost = (owned: ReadonlySet<string>, l: GunLoadout): number => {
    const c = loadoutCost(owned, l);
    return c > 0 ? c + fee : 0;
  };

  let opened = false;
  let gun: GunKind = GUN_ORDER[0];
  let draft: GunLoadout = {};

  const root = document.createElement('div');
  root.id = rootId;

  const frame = document.createElement('div');
  frame.className = 'am-sheet';
  frame.style.display = 'none';
  frame.setAttribute('role', 'dialog');
  frame.setAttribute('aria-modal', 'true');
  frame.setAttribute('aria-label', `${shopName} gun mods`);

  const mk = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };

  // Sign board: hazard-stripe header
  const head = mk('div', 'am-sign');
  const plate = mk('div', 'am-plate');
  const sloganText = opts.slogan ?? BRANDS['ammu-gnation'].slogan;
  plate.append(mk('h2', 'am-title', shopName), mk('div', 'am-slogan', sloganText));
  const closeBtn = mk('button', 'am-close', '✕');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', `Close ${shopName}`);
  head.append(plate, closeBtn);

  // Counter: staff portrait, name and the speech line
  const staff = opts.quipShop ? staffOf(opts.quipShop) : null;
  const counter = mk('div', 'am-counter');
  const quipEl = mk('div', 'am-quip');
  const says = mk('div', 'am-says');
  if (staff) {
    const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
    const portrait = mk('div', 'am-portrait');
    portrait.style.setProperty('--hat', hex(staff.look.hat));
    portrait.style.setProperty('--beard', hex(staff.look.beard));
    portrait.append(mk('div', 'am-hat'), mk('div', 'am-face'), mk('div', 'am-eyes'), mk('div', 'am-beard'));
    portrait.setAttribute('aria-hidden', 'true');
    counter.appendChild(portrait);
    says.append(mk('div', 'am-name', staff.name), mk('div', 'am-role', staff.role), quipEl);
  } else {
    says.appendChild(quipEl);
  }
  counter.appendChild(says);
  const sayOpening = (): void => {
    quipEl.textContent = staff ? `“${staff.firstLine}”` : sloganText;
  };
  sayOpening();

  // Weapon tabs: the counter strip
  const tabsEl = mk('div', 'am-tabs');
  const tabButtons: { kind: GunKind; btn: HTMLButtonElement }[] = [];
  for (const k of GUN_ORDER) {
    const btn = mk('button', 'am-tab');
    btn.type = 'button';
    btn.append(prefabIconElement(GUNS[k].prefab, '🔫', 22), GUNS[k].name);
    btn.addEventListener('click', () => selectGun(k));
    tabButtons.push({ kind: k, btn });
    tabsEl.appendChild(btn);
  }

  // The wall: stats plate and mod rails (scrolls inside the sheet)
  const bodyEl = mk('div', 'am-list');
  let statsEl: HTMLElement = document.createElement('div');

  // Foot: total and the three buttons, always visible
  const foot = mk('div', 'am-foot');
  const priceEl = mk('div', 'am-total');
  const priceLines = mk('div', 'am-lines');
  const priceWrap = mk('div', 'am-pricebox');
  priceWrap.append(priceEl, priceLines);

  const btnRow = mk('div', 'am-btns');
  const testBtn = mk('button', 'am-test', '🔊 Test fire');
  testBtn.type = 'button';
  const resetBtn = mk('button', 'am-reset', 'Reset');
  resetBtn.type = 'button';
  const buyBtn = mk('button', 'am-buy', 'Buy & Fit');
  buyBtn.type = 'button';
  btnRow.append(testBtn, resetBtn, buyBtn);
  foot.append(priceWrap, btnRow);

  frame.append(head, counter, tabsEl, bodyEl, foot);
  root.appendChild(frame);
  ui.appendChild(root);

  // The sheet is modal for input: pointer and touch must not reach the game behind it.
  frame.addEventListener('pointerdown', (e) => e.stopPropagation());
  frame.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });

  function markTabs(): void {
    for (const t of tabButtons) {
      const on = t.kind === gun;
      t.btn.classList.toggle('active', on);
      t.btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  /** Fitted -> draft for every stat row, with a green up or red down arrow when the draft is better or worse. */
  function renderStats(): void {
    const fitted = moddedGun(gun, fittedLoadout(gun));
    const now = moddedGun(gun, draft);
    statsEl.innerHTML = '';
    for (const r of STAT_ROWS) {
      const row = document.createElement('div');
      row.className = 'am-row';
      const lab = document.createElement('span');
      lab.className = 'am-lab';
      lab.textContent = r.label;
      const val = document.createElement('span');
      val.className = 'am-val';
      const before = r.text(fitted);
      const after = r.text(now);
      val.textContent = before === after ? after : `${before} -> ${after}`;
      row.append(lab, val);
      if (r.val) {
        const s = r.val(fitted);
        const d = r.val(now);
        if (Math.abs(d - s) > 1e-9) {
          const better = r.upBetter ? d > s : d < s;
          const arrow = document.createElement('span');
          arrow.className = better ? 'am-up' : 'am-down';
          arrow.textContent = better ? '▲' : '▼';
          val.appendChild(arrow);
        }
      }
      statsEl.appendChild(row);
    }
  }

  function refreshPrice(): void {
    if (!opened) return;
    const owned = ownedMods(gun);
    const cost = orderCost(owned, draft);
    const acorns = deps.acorns();
    priceEl.textContent = `Total ${cost} 🌰 (you have ${acorns})`;
    const lines = loadoutIds(draft)
      .filter((id) => !owned.has(id))
      .map((id) => {
        const m = getMod(id);
        return m ? `${m.name} ${m.price} 🌰` : '';
      })
      .filter((s) => s !== '');
    if (cost > 0 && fee > 0) lines.push(`${opts.feeLabel ?? 'Fee'} ${fee} 🌰`);
    priceLines.textContent = lines.length === 0 ? 'Nothing to pay for yet.' : lines.join(' · ');

    const fitted = fittedLoadout(gun);
    const same = MOD_SLOTS.every((s) => (draft[s] ?? '') === (fitted[s] ?? ''));
    buyBtn.textContent = cost > 0 ? 'Buy & Fit' : 'Fit';
    buyBtn.disabled = same || cost > acorns;
  }

  /** Rebuild the stats and one card row per slot for the selected gun. */
  function buildBody(): void {
    bodyEl.innerHTML = '';
    const spec = mk('div', 'am-spec');
    spec.appendChild(mk('div', 'am-spec-h', 'Spec plate (fitted -> new)'));
    statsEl = mk('div', 'am-stats');
    spec.appendChild(statsEl);
    bodyEl.appendChild(spec);

    const owned = ownedMods(gun);
    const fitted = fittedLoadout(gun);
    for (const slot of slotsFor(gun)) {
      const rail = mk('div', 'am-rail');
      rail.appendChild(mk('div', 'am-rail-label', `${SLOT_ICONS[slot]} ${SLOT_NAMES[slot]}`));
      const pegs = mk('div', 'am-pegs');
      const items = [
        { id: 'none', name: 'Stock', blurb: 'Nothing bolted on.', price: 0 },
        ...modsFor(gun, slot).map((m) => ({ id: m.id, name: m.name, blurb: m.blurb, price: m.price })),
      ];
      const cards: HTMLButtonElement[] = [];
      const mark = (): void => {
        items.forEach((it, i) => cards[i].setAttribute('aria-pressed', (draft[slot] ?? 'none') === it.id ? 'true' : 'false'));
      };
      for (const it of items) {
        const card = mk('button', 'am-card');
        card.type = 'button';
        card.title = it.blurb;
        const thumb = thumbFor(it.id, slot);
        const tw = mk('span', 'am-thumb');
        if (thumb) tw.appendChild(thumb);
        const price = mk('span', 'am-card-price', it.id === 'none' ? 'Free' : `${it.price} 🌰`);
        if (it.id !== 'none') {
          if (fitted[slot] === it.id) { price.textContent = 'Fitted'; price.classList.add('am-mark'); }
          else if (owned.has(it.id)) { price.textContent = 'Owned'; price.classList.add('am-mark'); }
        }
        card.append(tw, mk('span', 'am-card-name', it.name), price);
        card.addEventListener('click', () => {
          if (it.id === 'none') delete draft[slot];
          else draft[slot] = it.id;
          mark();
          renderStats();
          refreshPrice();
          deps.preview(gun, { ...draft });
        });
        cards.push(card);
        pegs.appendChild(card);
      }
      mark();
      rail.appendChild(pegs);
      bodyEl.appendChild(rail);
    }
    renderStats();
  }

  /** Select a weapon: its fitted loadout becomes the draft, and the display shows it. */
  function selectGun(g: GunKind): void {
    gun = g;
    draft = fittedLoadout(g);
    markTabs();
    buildBody();
    deps.preview(g, { ...draft });
    refreshPrice();
  }

  function onKeydown(e: KeyboardEvent): void {
    if (e.code === 'Escape' && opened) close();
  }

  function open(g: GunKind): void {
    if (opened) close();
    opened = true;
    sayOpening();
    frame.style.display = '';
    selectGun(g);
    if (document.pointerLockElement) document.exitPointerLock();
    window.addEventListener('keydown', onKeydown);
  }

  function close(): void {
    if (!opened) return;
    opened = false;
    window.removeEventListener('keydown', onKeydown);
    frame.style.display = 'none';
    bodyEl.innerHTML = '';
    draft = {};
    deps.onClose();
  }

  closeBtn.addEventListener('click', () => close());

  testBtn.addEventListener('click', () => {
    if (!opened) return;
    deps.testFire(gun, { ...draft });
  });

  resetBtn.addEventListener('click', () => {
    if (!opened) return;
    draft = fittedLoadout(gun);
    buildBody();
    deps.preview(gun, { ...draft });
    refreshPrice();
  });

  buyBtn.addEventListener('click', () => {
    if (!opened) return;
    const owned = ownedMods(gun);
    const cost = orderCost(owned, draft);
    if (cost > 0 && !deps.spend(cost, shopName)) {
      hud.toast(opts.quipShop ? quipToast(staffOf(opts.quipShop).name, quipFor(opts.quipShop, null)) : `${shopName}: not enough Acorns.`);
      deps.play('alarm');
      return;
    }
    // Work out what is new before buying (buyMods adds to the owned set in place).
    const bought = loadoutIds(draft).filter((id) => !owned.has(id));
    buyMods(gun, bought);
    fitLoadout(gun, draft);
    deps.play('reload');
    const quip = opts.quipShop ? ammuPurchase(bought) : null;
    if (opts.quipShop && quip) {
      const line = quipFor(opts.quipShop, quip);
      hud.toast(quipToast(staffOf(opts.quipShop).name, line));
      quipEl.textContent = `“${line}”`;
    }
    else hud.toast(bought.length > 0 ? 'AMMU-GNATION: Bolted on.' : 'Fitted.');
    buildBody();
    refreshPrice();
    deps.onFit({ gun, bought, spent: cost, loadout: fittedLoadout(gun) });
  });

  return {
    open,
    close,
    isOpen: () => opened,
  };
}
