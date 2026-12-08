// The arsenal panel: equip, craft and fit attachments. Its own toggle button (and Q on a keyboard) opens it.
import type { Arsenal } from '../game/arsenal';
import type { Cost } from '../combat/types';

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

// STUB (foundation): replaced by the arsenal-panel issue.
export function createArsenalPanel(ui: HTMLElement, opts: ArsenalPanelOpts): ArsenalPanel {
  void ui; void opts;
  return { open() {}, close() {}, toggle() {}, isOpen: () => false, refresh() {}, setButtonVisible() {}, dispose() {} };
}
