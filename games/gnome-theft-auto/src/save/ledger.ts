// The Ledger phone app (E08): Acorns, Kiln-Debt and every loan beside it (pay a loan down), the properties owned and
// the ones for sale (buy on a loan through ownership.ts). E10 / E16 only register PropertyDefs; they show up here.
// FX20: the Ledger renders inside the Gnomlet tablet with the kit (gnomlet/kit.ts); it has no sheet of its own.
// DOM only at render time; every action goes through deps.
import { ECON_ACH } from './econAchievements';
import { listProperties } from './ownership';
import type { Economy } from './economy';
import type { Ownership, PropertyDef } from './ownership';
import type { Phone } from '../phone/phone';
import type { Sfx } from '../types';
import { mountGnomletApp } from '../gnomlet/registry';
import { openGnomlet, closeGnomlet } from '../gnomlet/gnomlet';
import { kitSection, kitCard, kitBtn, kitChip, kitEmpty, kitMsg, kitEl, formatAcorns } from '../gnomlet/kit';

export interface LedgerDeps {
  /** The shared #ui element (kept for the game's wiring; the Ledger renders in the Gnomlet). */
  ui: HTMLElement;
  hud: { toast(text: string, ms?: number): void; banner(text: string, ms?: number): void };
  phone: Phone;
  economy: Pick<Economy, 'state' | 'payLoan' | 'totalOwed'>;
  ownership: Ownership;
  play(sfx: Sfx): void;
  achievements: { unlock(id: string): unknown };
  blocked(): string | null;
  /** Ledger shown (true) or hidden (false): the game holds its controls meanwhile. */
  onOpenChange?(open: boolean): void;
}

export interface Ledger {
  /** True while the Ledger app is mounted in the tablet. */
  isOpen(): boolean;
  /** Open the tablet on the Ledger. */
  open(): void;
  /** Close the tablet if it shows the Ledger. */
  close(): void;
}

export type PropertyAction = 'owned' | 'buy' | 'hint';

/**
 * What a property row offers: 'owned' (no action), 'buy' (a Buy button) or 'hint' (the buyHint line instead).
 * A property with remoteBuy can be bought here; one with only a buyHint is bought somewhere else.
 */
export function propertyAction(def: Pick<PropertyDef, 'buyHint' | 'remoteBuy'>, owned: boolean): PropertyAction {
  if (owned) return 'owned';
  if (def.remoteBuy) return 'buy';
  if (def.buyHint) return 'hint';
  return 'buy';
}

export function createLedger(deps: LedgerDeps): Ledger {
  let mounted = false;
  let root: HTMLElement | null = null;
  let message = '';

  function payLoanAction(id: string, name: string, amount: number | 'all', remaining: number): void {
    const want = amount === 'all' ? remaining : amount;
    const paid = deps.economy.payLoan(id, want);
    if (paid <= 0) {
      message = 'Not enough Acorns.';
      render();
      return;
    }
    message = '';
    deps.play('door');
    deps.hud.toast(`Paid ${formatAcorns(paid)} off the ${name}.`);
    const stillOpen = deps.economy.state().loans.some((l) => l.id === id);
    if (!stillOpen) deps.hud.banner(`${name} paid off.`);
    render();
  }

  function buyAction(id: string, name: string): void {
    const r = deps.ownership.buyProperty(id);
    if (!r.ok) {
      message = r.error;
      render();
      return;
    }
    message = '';
    deps.hud.banner(`${name} is yours`);
    deps.play('door');
    deps.achievements.unlock(ECON_ACH.property);
    render();
  }

  function render(): void {
    if (!root) return;
    const s = deps.economy.state();
    const nodes: HTMLElement[] = [];

    nodes.push(kitEl('div', 'gnl-note', `${formatAcorns(s.acorns)} in the wallet`));

    // Owed
    nodes.push(kitSection('Owed'));
    if (s.debtPaidOff || s.debtRemaining <= 0) {
      nodes.push(kitCard({ title: 'Clay-Mart Kiln-Debt', chip: kitChip('Paid off', 'yours') }));
    } else {
      nodes.push(kitCard({ title: 'Clay-Mart Kiln-Debt', meta: [formatAcorns(s.debtRemaining)] }));
    }
    for (const loan of s.loans) {
      nodes.push(kitCard({
        title: loan.name,
        meta: [`${formatAcorns(loan.remaining)} of ${formatAcorns(loan.principal)} left`],
        actions: [
          kitBtn('Pay 50', () => payLoanAction(loan.id, loan.name, 50, loan.remaining)),
          kitBtn('Pay all', () => payLoanAction(loan.id, loan.name, 'all', loan.remaining), 'ghost'),
        ],
      }));
    }
    nodes.push(kitEl('div', 'gnl-note', `Total owed ${formatAcorns(deps.economy.totalOwed())}`));

    // Property
    nodes.push(kitSection('Property'));
    const defs = listProperties();
    if (defs.length === 0) {
      nodes.push(kitEmpty({ icon: '📒', text: 'Nothing for sale yet.' }));
    }
    for (const def of defs) {
      const owned = deps.ownership.ownsProperty(def.id);
      const action = propertyAction(def, owned);
      const meta: string[] = [];
      if (def.blurb) meta.push(def.blurb);
      meta.push(`Price ${formatAcorns(def.price)} · ${formatAcorns(def.down)} down · rest on a loan`);
      if (action === 'hint' && def.buyHint) meta.push(def.buyHint);
      nodes.push(kitCard({
        title: def.name,
        meta,
        chip: owned ? kitChip('Yours', 'yours') : kitChip('For sale', 'sale'),
        actions: action === 'buy' ? [kitBtn('Buy', () => buyAction(def.id, def.name))] : undefined,
      }));
    }

    nodes.push(kitMsg(message));
    root.replaceChildren(...nodes);
  }

  mountGnomletApp('ledger', (el) => {
    root = el;
    mounted = true;
    message = '';
    if (document.pointerLockElement) document.exitPointerLock();
    render();
    deps.onOpenChange?.(true);
    return () => {
      mounted = false;
      root = null;
      el.replaceChildren();
      deps.onOpenChange?.(false);
    };
  });

  deps.phone.addApp({
    id: 'ledger',
    label: 'Ledger',
    icon: '📒',
    detail: () => {
      const s = deps.economy.state();
      return `${formatAcorns(s.acorns)} · owe ${formatAcorns(deps.economy.totalOwed())}`;
    },
    run() {
      const blocked = deps.blocked();
      if (blocked) deps.hud.toast(blocked);
      else openGnomlet('ledger');
    },
  });

  return {
    isOpen: () => mounted,
    open: () => openGnomlet('ledger'),
    close: () => {
      if (mounted) closeGnomlet();
    },
  };
}
