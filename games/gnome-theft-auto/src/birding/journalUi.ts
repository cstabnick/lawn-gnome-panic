// Birding: the field journal and the hide counter. Two tabs: Life list (every species as a card, a black silhouette
// until seen) and, at the Reedwatch Hide only, Counter (Dunnock Pell's tip, milestone pay-out, optics shop).
// The body renders inside the Gnomlet tablet (R1 FX20, D37) with the kit: the tablet's bar shows the title and
// Back / Home / Close. `open()` routes to the tablet; `mount()` is the tablet's body.
import { prefabIconElement } from '@lawn/prefabs';
import { closeGnomlet, isGnomletOpen, openGnomlet } from '../gnomlet/gnomlet';
import {
  formatAcorns, kitBtn, kitCard, kitChip, kitEl, kitSection, kitTabs,
} from '../gnomlet/kit';
import type { GnomletCtx } from '../gnomlet/registry';
import type { Sfx } from '../types';
import type { BirdStore } from './birdSave';
import { HIDE, MILESTONES, OPTICS, type BirdSpecies } from './types';

export interface JournalDeps {
  birds: readonly BirdSpecies[];
  store: BirdStore;
  acorns(): number;
  spend(amount: number, reason: string): boolean;
  earn(amount: number, reason: string): void;
  play(sfx: Sfx): void;
  /** Play a species' call (the journal's play button on heard and seen entries). */
  playCall(id: string): void;
  /** The keeper's tip: one line naming a bird likely near here now. */
  tip(): string;
  /** Milestones were claimed for `acorns` (already paid). */
  onClaim(acorns: number): void;
  /** OPTICS[index] was bought (already paid). */
  onOptics(index: number): void;
}

export interface JournalUi {
  /** 'list' = the life list; 'hide' = the keeper's counter (milestones, optics, tip): only offered when atHide.
   *  Opens the tablet on the journal. */
  open(tab: 'list' | 'hide', atHide: boolean): void;
  /** Closes the tablet if it shows the journal. */
  close(): void;
  /** True while the journal's body is mounted in the tablet. */
  isOpen(): boolean;
  /** Redraw after the save changed (a no-op unless mounted). */
  refresh(): void;
  /** The tablet's body: builds into `root`, returns the cleanup. `ctx` sets the bar title on the counter tab. */
  mount(root: HTMLElement, ctx?: GnomletCtx): () => void;
}

const APP_ID = 'birdJournal';

/** 'waterfowl' -> 'Waterfowl'. */
function capitalise(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Black (0x000000) body for a species not yet seen or heard: the silhouette the journal has always drawn. */
const SILHOUETTE = 0x000000;

export function createJournalUi(deps: JournalDeps): JournalUi {
  let tab: 'list' | 'hide' = 'list';
  let atHide = false;
  let root: HTMLElement | null = null;
  let ctx: GnomletCtx | null = null;
  const store = deps.store;
  const total = deps.birds.length;

  // Icons are rendered once per species and look (prefabIconElement draws a canvas) and reused on every refresh.
  const icons = new Map<string, HTMLElement>();
  function iconFor(s: BirdSpecies, silhouette: boolean): HTMLElement {
    const key = `${s.id}|${silhouette}`;
    let icon = icons.get(key);
    if (!icon) {
      icon = prefabIconElement(s.prefab, '🐦', 48, silhouette ? SILHOUETTE : s.tint);
      icons.set(key, icon);
    }
    return icon;
  }

  function listNodes(): HTMLElement[] {
    const out: HTMLElement[] = [];
    const seen = store.seenCount();
    out.push(kitSection(`Life list ${seen}/${total} · Photos ${store.photoCount()}`));

    const next = MILESTONES[store.data().claimed];
    out.push(kitEl('div', 'gnl-note', next
      ? `Next: ${next.label} (${next.count || total})`
      : 'All milestones reached'));

    const list = kitEl('div', 'gnl-list');
    const d = store.data();
    for (const s of deps.birds) {
      const isSeen = store.hasSeen(s.id);
      const isHeard = store.hasHeard(s.id);
      const known = isSeen || isHeard;
      const actions: HTMLElement[] = [];
      if (known) actions.push(kitBtn('▶ Call', () => deps.playCall(s.id), 'ghost'));

      if (isSeen) {
        const sighting = d.seen[s.id];
        const photo = store.hasPhoto(s.id) ? ' · 📷' : '';
        list.append(kitCard({
          title: s.name,
          icon: iconFor(s, false),
          meta: [capitalise(s.group), s.blurb, `First seen ${sighting.first} · seen ${sighting.count}x${photo}`],
          chip: kitChip(capitalise(s.rarity), 'info'),
          actions,
        }));
      } else {
        // The rarity of an unseen bird is not known yet: a line of text, not a badge.
        const meta = isHeard ? ['Heard, not yet seen', s.hint, 'Rarity unknown'] : [s.hint, 'Rarity unknown'];
        list.append(kitCard({
          title: isHeard ? s.name : '???',
          icon: iconFor(s, true),
          meta,
          actions,
        }));
      }
    }
    out.push(list);
    return out;
  }

  function hideNodes(): HTMLElement[] {
    const out: HTMLElement[] = [
      kitEl('div', 'gnl-note', `${HIDE.keeper} keeps the counter`),
      kitEl('div', 'gnl-note', `${HIDE.keeper}: "${deps.tip()}"`),
    ];

    // Milestones
    out.push(kitSection('Milestones'));
    const claimed = store.data().claimed;
    const pending = store.claimable(total);
    if (pending.length > 0) {
      const sum = pending.reduce((a, m) => a + m.acorns, 0);
      out.push(kitBtn(`Collect ${formatAcorns(sum)}`, () => {
        const n = store.claim(total);
        deps.earn(n, 'Birding milestone');
        deps.onClaim(n);
        render();
      }));
    }
    const milestones = kitEl('div', 'gnl-list');
    MILESTONES.forEach((m, i) => {
      const done = i < claimed;
      milestones.append(kitCard({
        title: m.label,
        meta: [formatAcorns(m.acorns)],
        chip: done ? kitChip('Collected', 'yours') : undefined,
      }));
    });
    out.push(milestones);

    // Optics
    out.push(kitSection('Optics'));
    const owned = store.optics();
    const optics = kitEl('div', 'gnl-list');
    OPTICS.forEach((o, i) => {
      let action: HTMLButtonElement;
      if (i <= owned) {
        action = kitBtn('Owned', () => {}, 'ghost');
        action.disabled = true;
      } else {
        action = kitBtn(`Buy for ${formatAcorns(o.price)}`, () => {
          if (action.disabled) return;
          if (deps.spend(o.price, o.name)) {
            store.setOptics(i);
            deps.onOptics(i);
            deps.play('shutter');
            render();
          }
        });
        action.disabled = deps.acorns() < o.price;
      }
      optics.append(kitCard({
        title: o.name,
        meta: [`${o.zooms.map((z) => `${z}x`).join(' / ')} · ${o.blurb}`],
        actions: [action],
      }));
    });
    out.push(optics);
    return out;
  }

  function render(): void {
    if (!root) return;
    if (!atHide && tab === 'hide') tab = 'list';
    ctx?.setTitle(tab === 'hide' ? HIDE.name : 'Field journal');
    const nodes: HTMLElement[] = [];
    if (atHide) {
      nodes.push(kitTabs([{ id: 'list', label: 'Life list' }, { id: 'hide', label: 'Counter' }], tab, (t) => {
        tab = t;
        render();
      }));
    }
    nodes.push(...(tab === 'hide' ? hideNodes() : listNodes()));
    root.replaceChildren(...nodes);
  }

  function open(t: 'list' | 'hide', at: boolean): void {
    tab = t;
    atHide = at;
    openGnomlet(APP_ID);
    render();
  }

  function close(): void {
    if (root && isGnomletOpen()) closeGnomlet();
  }

  function mount(el: HTMLElement, c?: GnomletCtx): () => void {
    root = el;
    ctx = c ?? null;
    if (document.pointerLockElement) document.exitPointerLock();
    render();
    return () => {
      root = null;
      ctx = null;
      el.replaceChildren();
    };
  }

  return {
    open,
    close,
    isOpen: () => root !== null,
    refresh: render,
    mount,
  };
}
