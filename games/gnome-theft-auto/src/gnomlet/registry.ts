// The Gnomlet app registry (L94/E07). The Gnomlet is the in-game tablet (gnomlet.ts) that replaced the More menu and
// the phone list: every app on its home screen is registered here, so later epics add an app without editing the menu.
//
//   registerGnomletApp({ id: 'ledger', label: 'Ledger', icon: '📒', group: 'money', run: () => openLedger() });
//   registerGnomletApp({ id: 'gnomey-bird', label: 'Gnomey Bird', icon: '🐦', group: 'fun',
//                        open: (root, ctx) => { ...build into root...; return () => cleanup(); } });
//
// An app either `run()`s (the tablet closes first, then the app does its thing: the map, the taxi, Sling-Lift), or
// `open(root, ctx)`s inside the tablet's screen. Menu-like panels (Bag, Ledger, Kiln-Shield, Jobs, the Exchange, the
// journals) render inside the tablet (R1 FX20, D37): a module that registered a `run()` app (often through
// `phone.addApp`, or a bridged action) adds its in-tablet body with `mountGnomletApp(id, (root, ctx) => ...)`, which wins
// over `run()`. The panel drops its own backdrop and close button there; Back and ⌂ work everywhere.
// Pure data, no DOM at import (tests run in node).

/** Home-screen groups. 'phone' and 'world' are the pre-FX20 ids, kept so older callers still type-check: 'phone' draws
 *  under Calls, 'world' under Work unless `GROUP_OF` places the app. */
export type GnomletGroup = 'here' | 'calls' | 'work' | 'money' | 'sport' | 'journals' | 'fun' | 'system' | 'phone' | 'world';

/** Home-screen groups in order, with their headings (G9#28). */
export const GNOMLET_GROUPS: readonly { id: GnomletGroup; title: string }[] = [
  { id: 'here', title: 'Here' },
  { id: 'calls', title: 'Calls and map' },
  { id: 'work', title: 'Work' },
  { id: 'money', title: 'Money and home' },
  { id: 'sport', title: 'Sport and places' },
  { id: 'journals', title: 'Journals' },
  { id: 'fun', title: 'Fun' },
  { id: 'system', title: 'Settings' },
];

/** Where each known app sits (G9#28), whatever group its module asked for. One table, so the regroup lives here. */
export const GROUP_OF: Readonly<Record<string, { group: GnomletGroup; order: number }>> = {
  taxi: { group: 'calls', order: 10 },
  'sling-lift': { group: 'calls', order: 20 },
  map: { group: 'calls', order: 30 },
  jobs: { group: 'work', order: 10 },
  'kerbside-exchange': { group: 'work', order: 20 },
  bag: { group: 'money', order: 10 },
  ledger: { group: 'money', order: 20 },
  'kiln-shield': { group: 'money', order: 30 },
  home: { group: 'money', order: 40 },
  farm: { group: 'money', order: 50 },
  modKit: { group: 'money', order: 60 },
  'race-club': { group: 'sport', order: 10 },
  'ski-runs': { group: 'sport', order: 20 },
  'founders-green': { group: 'sport', order: 30 },
  hedgeworth: { group: 'sport', order: 40 },
  tubing: { group: 'sport', order: 50 },
  journal: { group: 'journals', order: 10 },
  birdJournal: { group: 'journals', order: 20 },
  huntJournal: { group: 'journals', order: 30 },
  fishJournal: { group: 'journals', order: 40 },
  'unmown-checklist': { group: 'journals', order: 50 },
  'gnomey-bird': { group: 'fun', order: 10 },
  emote: { group: 'fun', order: 20 },
  party: { group: 'fun', order: 30 },
  options: { group: 'system', order: 10 },
  mute: { group: 'system', order: 30 },
  firstPerson: { group: 'system', order: 40 },
  trainer: { group: 'system', order: 50 },
};

const LEGACY_GROUP: Partial<Record<GnomletGroup, GnomletGroup>> = { phone: 'calls', world: 'work' };

/** The group an app draws under: GROUP_OF first, then its own group (legacy ids mapped), else Work. */
export function groupOf(app: Pick<GnomletApp, 'id' | 'group'>): GnomletGroup {
  const g = GROUP_OF[app.id]?.group ?? app.group ?? 'work';
  return LEGACY_GROUP[g] ?? g;
}

function orderOf(app: Pick<GnomletApp, 'id' | 'order'>): number {
  return GROUP_OF[app.id]?.order ?? app.order ?? 50;
}

export interface GnomletCtx {
  /** Close the whole tablet. */
  close(): void;
  /** Back to the home screen. */
  home(): void;
  /** Change the title bar text while the app is open. */
  setTitle(text: string): void;
}

export interface GnomletApp {
  /** Unique. For an app that mirrors an action of ui/actions.ts, the ActionId (pins and pad hints use it). */
  id: string;
  label: string;
  /** Emoji or short text for the icon. */
  icon: string;
  group?: GnomletGroup;
  /** Lower first within the group. Default 50. */
  order?: number;
  /** One line under the label (fee, status), re-read every time the home screen draws. */
  detail?(): string;
  /** A small badge on the icon (a count, '!'), or null / '' for none. */
  badge?(): string | number | null;
  /** False hides the app right now. Default: always shown. */
  available?(): boolean;
  /** Opens inside the tablet screen. `root` is empty and fills the screen; return a cleanup run when the app closes. */
  open?(root: HTMLElement, ctx: GnomletCtx): void | (() => void);
  /** Or: the tablet closes, then this runs. Used when `open` is absent. */
  run?(): void;
  /** Why the app cannot open right now (a cutscene, a shop open...), or null. An in-tablet app shows this instead of
   *  its body. */
  blocked?(): string | null;
}

/** An in-tablet body: build into `root` (empty, inside the tablet's scrolling screen), return a cleanup. */
export type GnomletMount = (root: HTMLElement, ctx: GnomletCtx) => void | (() => void);

const apps = new Map<string, GnomletApp>();
const mounts = new Map<string, GnomletMount>();
const listeners = new Set<() => void>();

/**
 * Gives app `id` an in-tablet body (D37). It wins over the app's `run()`, whether the app is registered before or
 * after this call (a bridged action, a `phone.addApp`). Keep the old `run()` for callers outside the tablet.
 */
export function mountGnomletApp(id: string, mount: GnomletMount): void {
  mounts.set(id, mount);
  for (const cb of listeners) cb();
}

/** Adds an app (or replaces the one with the same id). */
export function registerGnomletApp(app: GnomletApp): void {
  if (!app.open && !app.run) throw new Error(`gnomlet app ${app.id} needs open or run`);
  apps.set(app.id, app);
  for (const cb of listeners) cb();
}

export function unregisterGnomletApp(id: string): void {
  if (apps.delete(id)) for (const cb of listeners) cb();
}

/** The app, with its in-tablet body from mountGnomletApp when one was given. */
export function getGnomletApp(id: string): GnomletApp | undefined {
  const app = apps.get(id);
  const mount = mounts.get(id);
  return app && mount ? { ...app, open: mount } : app;
}

const GROUP_ORDER = new Map(GNOMLET_GROUPS.map((g, i) => [g.id, i]));

/** Available apps, by group then order then label. */
export function listGnomletApps(): GnomletApp[] {
  return [...apps.keys()]
    .map((id) => getGnomletApp(id)!)
    .filter((a) => (a.available ? a.available() : true))
    .sort((a, b) => (GROUP_ORDER.get(groupOf(a))! - GROUP_ORDER.get(groupOf(b))!)
      || orderOf(a) - orderOf(b) || a.label.localeCompare(b.label));
}

/** Called when an app is added or removed (the open tablet redraws). */
export function onGnomletAppsChange(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Tests only. */
export function _resetGnomletApps(): void {
  apps.clear();
  mounts.clear();
}
