// The bag (E08, L33, FX20): two tabs. Bag: every item held, with Use and a quick-slot star. Crumbs & Co.: snacks and
// fun items for sale, delivered straight into the bag. The body lives in the Gnomlet tablet (mountGnomletApp, D37) and
// is built with the Gnomlet kit; every action goes through deps.
import { prefabIconElement } from '@lawn/prefabs';
import { ITEMS, STACK_MAX, type Inventory, type ItemDef } from '../save/inventory';
import { closeGnomlet, isGnomletOpen, openGnomlet } from '../gnomlet/gnomlet';
import { formatAcorns, kitBtn, kitCard, kitEl, kitEmpty, kitMsg, kitTabs } from '../gnomlet/kit';

export type BagTab = 'bag' | 'shop';

export interface BagUiDeps {
  inventory: Inventory;
  acorns(): number;
  /** Use one of id. Error sentence ("You are not cracked."), or null when it was used. */
  useItem(id: string): string | null;
  /** Buy one of id at Crumbs & Co. Error sentence, or null when it is in the bag. */
  buy(id: string): string | null;
  /** The bag body shown (true) or hidden (false). */
  onOpenChange?(open: boolean): void;
}

export interface BagUi {
  /** Open the tablet on the Bag, on the given tab. */
  open(tab?: BagTab): void;
  /** Close the tablet if it shows the Bag. */
  close(): void;
  /** True while the Bag body is mounted in the tablet. */
  isOpen(): boolean;
  /** Re-render the mounted body (no-op when closed). */
  refresh(): void;
  /**
   * Render the Bag into the tablet's root (mountGnomletApp). `tab` wins over a tab queued by open(tab).
   * The returned cleanup unmounts it.
   */
  mount(root: HTMLElement, tab?: BagTab): () => void;
}

function emojiFor(def: ItemDef): string {
  if (def.kind === 'snack') return '🍎';
  if (def.kind === 'fun') return '🎉';
  return '🔧';
}

export function createBagUi(deps: BagUiDeps): BagUi {
  let root: HTMLElement | null = null;
  let tab: BagTab = 'bag';
  let queued: BagTab | null = null;
  let message = '';

  function iconFor(def: ItemDef): HTMLElement {
    const wrap = kitEl('span');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.append(prefabIconElement(def.prefab, emojiFor(def), 40));
    return wrap;
  }

  function bagCard(def: ItemDef, count: number): HTMLElement {
    const meta = [def.blurb, `×${count}` + (def.kind === 'snack' && def.heal !== undefined
      ? ` · +${Math.round(def.heal * 100)} %` : '')];
    const quickOn = deps.inventory.quick() === def.id;
    const use = kitBtn('Use', () => {
      message = deps.useItem(def.id) ?? '';
      render();
    });
    const star = kitBtn(quickOn ? '★' : '☆', () => {
      deps.inventory.setQuick(quickOn ? null : def.id);
      render();
    }, 'ghost');
    star.setAttribute('aria-label', 'Quick-use slot');
    star.setAttribute('aria-pressed', quickOn ? 'true' : 'false');
    return kitCard({ icon: iconFor(def), title: def.name, meta, actions: [use, star] });
  }

  function shopCard(def: ItemDef): HTMLElement {
    const price = def.price ?? 0;
    const held = deps.inventory.count(def.id);
    const full = held >= STACK_MAX;
    const broke = !full && deps.acorns() < price;
    const label = full ? 'Bag full' : broke ? 'Not enough' : 'Buy';
    const buy = kitBtn(label, () => {
      message = deps.buy(def.id) ?? '';
      render();
    });
    buy.disabled = full || broke;
    return kitCard({
      icon: iconFor(def),
      title: def.name,
      meta: [`${formatAcorns(price)} · held ${held}`, def.blurb],
      actions: [buy],
    });
  }

  function pick(id: BagTab): void {
    tab = id;
    message = '';
    render();
  }

  function render(): void {
    if (!root) return;
    const body = root;
    const held = deps.inventory.list();

    const nodes: HTMLElement[] = [
      kitTabs([{ id: 'bag', label: '🎒 Bag' }, { id: 'shop', label: '🍪 Crumbs & Co.' }], tab, pick),
      kitEl('div', 'gnl-note', `${formatAcorns(deps.acorns())} in the wallet`),
    ];

    if (tab === 'bag') {
      if (held.length === 0) {
        nodes.push(kitEmpty({
          icon: '🎒',
          text: 'Nothing in the bag yet. Crumbs & Co. sells snacks.',
          action: { label: 'Open Crumbs & Co.', run: () => pick('shop') },
        }));
      } else {
        for (const e of held) nodes.push(bagCard(e.def, e.count));
      }
    } else {
      for (const def of ITEMS) {
        if (def.price === undefined) continue;
        nodes.push(shopCard(def));
      }
    }
    nodes.push(kitMsg(message));
    body.replaceChildren(...nodes);
  }

  function mount(target: HTMLElement, next?: BagTab): () => void {
    root = target;
    tab = next ?? queued ?? tab;
    queued = null;
    message = '';
    render();
    deps.onOpenChange?.(true);
    return () => {
      if (root !== target) return;
      root = null;
      message = '';
      target.replaceChildren();
      deps.onOpenChange?.(false);
    };
  }

  function open(next: BagTab = 'bag'): void {
    if (root) {
      pick(next);
      return;
    }
    queued = next;
    openGnomlet('bag');
  }

  function close(): void {
    if (root && isGnomletOpen()) closeGnomlet();
  }

  deps.inventory.onChange(() => {
    if (root) render();
  });

  return {
    open,
    close,
    isOpen: () => root !== null,
    refresh: () => render(),
    mount,
  };
}
