// Sim jobs: the phone's Jobs app (the job board). Lists the four jobs with level, XP and perks, signs on or off,
// buys a licence, and calls a player cab (a real online driver) to a named place. Renders inside the Gnomlet tablet
// (R1 FX20, D37) with the gnomlet kit; the tablet drives the gamepad. runtime.ts feeds it a view.
import { closeGnomlet, openGnomlet } from '../gnomlet/gnomlet';
import { formatAcorns, kitBtn, kitCard, kitChip, kitEl, kitSection, kitStats } from '../gnomlet/kit';
import type { RiderPhase } from './cabCalls';
import type { JobId, WorkJobId } from './types';

export interface BoardRow {
  job: JobId;
  title: string;
  icon: string;
  employer: string;
  blurb: string;
  level: number;
  xpInto: number;
  xpNeed: number;
  licensed: boolean;
  /** Acorns to sign on (0 = free). */
  licence: number;
  onDuty: boolean;
  /** Why "Go on duty" cannot run now ("Get in a boat first."), or null when it can. */
  blocked: string | null;
  perks: string[];
  done: number;
  earned: number;
}

/** One on-foot workplace card (chef, mechanic, comedian) in the Workplaces section. */
export interface WorkRow {
  job: WorkJobId;
  title: string;
  icon: string;
  employer: string;
  blurb: string;
  level: number;
  levelTitle: string;
  xpInto: number;
  xpNeed: number;
  done: number;
  earned: number;
  perks: string[];
  place: string;
  /** The HUD route is pointing at this workplace. */
  routed: boolean;
}

export interface BoardView {
  rows: BoardRow[];
  /** The on-foot workplaces (Workplaces section). */
  work: WorkRow[];
  /** My player-cab call (rider side). */
  cab: { phase: RiderPhase; driver: string | null; dest: string | null };
  /** Where a cab can take me. */
  places: { id: string; name: string }[];
  /** On taxi duty: open player calls ("Bess -> Clay-Mart, 230 m"). */
  calls: { key: string; label: string }[];
  /** Online with other players (the cab section says "Online only" otherwise). */
  online: boolean;
  shiftEarned: number;
}

export interface BoardActions {
  duty(job: JobId): void;
  offDuty(): void;
  buyLicence(job: JobId): void;
  callCab(dest: string): void;
  cancelCab(): void;
  takeCall(key: string): void;
  /** Route the HUD to a workplace ("Show me"). */
  routeWork(job: WorkJobId): void;
  /** Drop the workplace route ("Stop route"). */
  clearRoute(): void;
}

export interface JobBoard {
  /** Stores the view and opens the Jobs app in the tablet. */
  open(view: BoardView): void;
  /** Redraw with a new view while mounted (no-op when not mounted). */
  refresh(view: BoardView): void;
  /** Closes the tablet if it shows the Jobs app. */
  close(): void;
  /** True while the Jobs body is mounted in the tablet. */
  isOpen(): boolean;
  /** Renders the board into the tablet's root. The returned cleanup unmounts it. */
  mount(root: HTMLElement, view: BoardView): () => void;
}

function jobCard(r: BoardRow, actions: BoardActions): HTMLElement {
  const meta = [r.employer, `Level ${r.level} · ${r.xpInto} of ${r.xpNeed} XP`, r.blurb, ...r.perks];
  if (r.blocked !== null && !r.onDuty) meta.push(r.blocked);

  let chip: HTMLElement | undefined;
  let action: HTMLButtonElement;
  if (r.onDuty) {
    chip = kitChip('On duty', 'yours');
    action = kitBtn('Go off duty', () => actions.offDuty());
  } else if (!r.licensed && r.licence > 0) {
    chip = kitChip('No licence', 'locked');
    action = kitBtn(`Licence ${formatAcorns(r.licence)}`, () => actions.buyLicence(r.job));
  } else {
    action = kitBtn('Go on duty', () => actions.duty(r.job));
    action.disabled = r.blocked !== null;
  }

  return kitCard({
    icon: r.icon,
    title: r.title,
    meta,
    chip,
    stats: [['Done', r.done], ['Earned', formatAcorns(r.earned)]],
    actions: [action],
  });
}

function workCard(r: WorkRow, actions: BoardActions): HTMLElement {
  const meta = [r.employer, `${r.levelTitle} · level ${r.level}`, `${r.xpInto} of ${r.xpNeed} XP`, r.blurb, ...r.perks,
    `Where: ${r.place}`];
  const action = r.routed
    ? kitBtn('Stop route', () => actions.clearRoute(), 'ghost')
    : kitBtn('Show me', () => actions.routeWork(r.job));
  return kitCard({
    icon: r.icon,
    title: r.title,
    meta,
    stats: [['Done', r.done], ['Earned', formatAcorns(r.earned)]],
    actions: [action],
  });
}

function note(text: string): HTMLElement {
  return kitEl('div', 'gnl-note', text);
}

function list(nodes: HTMLElement[]): HTMLElement {
  const box = kitEl('div', 'gnl-list');
  box.append(...nodes);
  return box;
}

function boardNodes(v: BoardView, actions: BoardActions): HTMLElement[] {
  const out: HTMLElement[] = [];
  out.push(list(v.rows.map((r) => jobCard(r, actions))));

  if (v.work.length > 0) {
    out.push(kitSection('Workplaces'), list(v.work.map((w) => workCard(w, actions))));
  }

  out.push(kitSection('Call a cab'));
  if (!v.online) {
    out.push(note('Online only: another player on taxi duty drives you.'));
  } else {
    const dest = v.cab.dest ?? 'your stop';
    const driver = v.cab.driver ?? 'A driver';
    switch (v.cab.phase) {
      case 'idle':
        out.push(list(v.places.map((p) => kitBtn(p.name, () => actions.callCab(p.id)))));
        break;
      case 'calling':
        out.push(note(`Waiting for a driver to ${dest}...`), kitBtn('Cancel', () => actions.cancelCab(), 'ghost'));
        break;
      case 'assigned':
        out.push(note(`${driver} is on the way`), kitBtn('Cancel', () => actions.cancelCab(), 'ghost'));
        break;
      case 'riding':
        out.push(note(`Riding with ${driver} to ${dest}`));
        break;
    }
  }

  if (v.calls.length > 0) {
    out.push(kitSection('Player calls'), list(v.calls.map((c) => kitBtn(c.label, () => actions.takeCall(c.key)))));
  }

  out.push(kitStats([['This shift', formatAcorns(v.shiftEarned)]]));
  return out;
}

export function createJobBoard(_ui: HTMLElement, actions: BoardActions): JobBoard {
  let view: BoardView | null = null;
  // The tablet's body root while the Jobs app is mounted, else null.
  let root: HTMLElement | null = null;

  function render(): void {
    if (!root || !view) return;
    root.replaceChildren(...boardNodes(view, actions));
  }

  function mount(r: HTMLElement, v: BoardView): () => void {
    root = r;
    view = v;
    render();
    return () => {
      if (root === r) root = null;
      r.replaceChildren();
    };
  }

  function open(v: BoardView): void {
    view = v;
    openGnomlet('jobs');
  }

  function refresh(v: BoardView): void {
    if (!root) return;
    view = v;
    render();
  }

  function close(): void {
    if (root !== null) closeGnomlet();
  }

  return { open, refresh, close, isOpen: () => root !== null, mount };
}
