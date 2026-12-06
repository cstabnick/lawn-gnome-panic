// The Kerbside Exchange phone app: Dot Pennywort's board of every non-story job (the city contracts first). Each row
// shows the title, who offers it, where, the reward and its state. Tapping an open job pins its giver as the map
// waypoint. The board is a Gnomlet app (D37): it renders inside the tablet with the kit. Lore: docs/lore/rulings.md
// (R-150); roadmap docs/roadmaps/gta-city-lore-quests.md (issue 1-7).
import type { PhoneApp } from '../phone/phone';
import { perkForQuest } from '../save/perks';
import { isQuestAvailable, type Quests } from '../quests/quests';
import { CITY_QUESTS } from '../quests/cityQuests';
import type { GiverDef, QuestDef, QuestSave } from '../quests/types';
import { unlockMet, unlockRule } from '../quests/unlocks';
import { closeGnomlet, isGnomletOpen, openGnomlet } from '../gnomlet/gnomlet';
import { mountGnomletApp, type GnomletCtx } from '../gnomlet/registry';
import { formatAcorns, kitBtn, kitCard, kitChip, kitEl, kitEmpty, kitSection } from '../gnomlet/kit';
import { clientOf } from './cityCast';
import { placeName } from './places';

export type ExchangeState = 'active' | 'open' | 'locked' | 'done';

export interface ExchangeRow {
  questId: string;
  title: string;
  giverId: string;
  who: string;
  place: string;
  reward: number;
  state: ExchangeState;
  city: boolean;
  note: string;
  /** The quest a locked row waits on (its "After ..." line), when it has one. */
  unlockedBy?: string;
}

const DEFAULT_REWARD = 250;
const STATE_ORDER: Record<ExchangeState, number> = { active: 0, open: 1, locked: 2, done: 3 };
const CITY_IDS = new Set(CITY_QUESTS.map((q) => q.id));
const APP_ID = 'kerbside-exchange';

/** The quest a locked job waits on: the side-unlock table's rule while it is unmet, else its prereq. */
function blockerOf(q: QuestDef, saves: Record<string, QuestSave>): string | undefined {
  const rule = unlockRule(q.id);
  return rule && !unlockMet(q.id, saves) ? rule.after : q.prereq;
}

/** The line under a row: what a locked job waits on, the perk an open or active job gives, or 'Done'. */
function noteFor(q: QuestDef, state: ExchangeState, quests: readonly QuestDef[], saves: Record<string, QuestSave>): string {
  if (state === 'done') return 'Done';
  if (state === 'locked') {
    const blockerId = blockerOf(q, saves);
    if (!blockerId) return '';
    const title = quests.find((x) => x.id === blockerId)?.title ?? blockerId;
    return `After "${title}"`;
  }
  const perk = perkForQuest(q.id);
  return perk ? `Perk: ${perk.name}` : '';
}

/** Pure. Every quest without a `chapter` (side quests, city contracts, Tessie, races), sorted for the board. */
export function exchangeRows(
  quests: readonly QuestDef[],
  givers: Record<string, GiverDef>,
  saves: Record<string, QuestSave>,
  activeId: string | null,
): ExchangeRow[] {
  const rows: ExchangeRow[] = [];
  for (const q of quests) {
    if (q.chapter !== undefined) continue;
    const giver = givers[q.giver];
    let state: ExchangeState;
    if (activeId === q.id) state = 'active';
    else if (saves[q.id]?.state === 'done') state = 'done';
    else if (isQuestAvailable(q, saves)) state = 'open';
    else state = 'locked';
    rows.push({
      questId: q.id,
      title: q.title,
      giverId: q.giver,
      who: clientOf(q.id)?.name ?? giver?.name ?? q.giver,
      place: giver ? placeName(giver.x, giver.z) : '',
      reward: q.rewardAcorns ?? DEFAULT_REWARD,
      state,
      city: CITY_IDS.has(q.id),
      note: noteFor(q, state, quests, saves),
      unlockedBy: state === 'locked' ? blockerOf(q, saves) : undefined,
    });
  }
  rows.sort((a, b) =>
    STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
    Number(b.city) - Number(a.city) ||
    a.place.localeCompare(b.place) ||
    a.title.localeCompare(b.title));
  return rows;
}

/**
 * Pure (D43). The Locked section: the first `max` locked rows, and how many more there are. A row whose unlocking quest
 * has not been seen in the journal (`seen` is false) reads "Later in the story" instead of naming that mission.
 */
export function lockedPreview(
  rows: readonly ExchangeRow[],
  seen: (questId: string) => boolean,
  max = 2,
): { shown: ExchangeRow[]; more: number } {
  const locked = rows.filter((r) => r.state === 'locked');
  const shown = locked.slice(0, max).map((r): ExchangeRow =>
    r.unlockedBy && !seen(r.unlockedBy) ? { ...r, note: 'Later in the story' } : { ...r });
  return { shown, more: locked.length - shown.length };
}

export const CITY_FIXTURE_ACHIEVEMENT = 'gta-kerbside-fixture';

/** Pure: all CITY_QUESTS are 'done' in saves. */
export function allCityDone(saves: Record<string, QuestSave>): boolean {
  return CITY_QUESTS.every((q) => saves[q.id]?.state === 'done');
}

export interface ExchangeDeps {
  ui: HTMLElement;
  phone: { addApp(app: PhoneApp): void };
  quests: Pick<Quests, 'getJournal' | 'pinGiver'>;
  hud: { toast(text: string, ms?: number): void };
  unlock(id: string): void;
}

export interface Exchange { isOpen(): boolean; open(): void; close(): void; update(dt: number): void }

export function installKerbsideExchange(deps: ExchangeDeps): Exchange {
  let mounted = false;
  let mountRoot: HTMLElement | null = null;
  let mountCtx: GnomletCtx | null = null;
  let current: ExchangeRow[] = [];
  let renderTimer = 0;

  function showOnMap(row: ExchangeRow): void {
    if (row.state === 'active') {
      deps.hud.toast('That job is on: follow the orange marker.');
    } else {
      deps.quests.pinGiver(row.giverId);
      deps.hud.toast(`Pinned: ${row.who} (${row.place}). Follow the route.`);
    }
    mountCtx?.close();
  }

  function rowCard(r: ExchangeRow, tappable: boolean): HTMLElement {
    const meta = [`${r.who} · ${r.place}`, r.note ? `${formatAcorns(r.reward)} · ${r.note}` : formatAcorns(r.reward)];
    const chip = r.city ? kitChip('City', 'info') : r.state === 'locked' ? kitChip('Locked', 'locked') : undefined;
    return kitCard({
      title: r.title,
      meta,
      chip,
      actions: tappable ? [kitBtn('Show on map', () => showOnMap(r))] : [],
    });
  }

  /** An empty Active or Open tab: say so, and offer the Jobs app where the work is (G9#7). */
  const noJobs = (): HTMLElement => kitEmpty({
    icon: '📋',
    text: 'No jobs here right now.',
    action: { label: 'Ask Pip for work', run: () => openGnomlet('jobs') },
  });

  function cardList(rows: readonly ExchangeRow[], tappable: boolean, empty?: () => HTMLElement): HTMLElement {
    if (rows.length === 0) return empty ? empty() : kitEl('div', 'gnl-note', 'None right now.');
    const list = kitEl('div', 'gnl-list');
    for (const r of rows) list.append(rowCard(r, tappable));
    return list;
  }

  function render(): void {
    if (!mounted || !mountRoot) return;
    const root = mountRoot;
    const snap = deps.quests.getJournal();
    current = exchangeRows(snap.quests, snap.givers, snap.saves, snap.activeId);
    const of = (s: ExchangeState) => current.filter((r) => r.state === s);
    const seen = (id: string) => snap.saves[id] !== undefined;
    const locked = lockedPreview(current, seen);

    root.replaceChildren();
    root.append(kitEl('div', 'gnl-note', "Dot Pennywort's board · Central Bus Stop"));
    root.append(kitSection('Active'), cardList(of('active'), true, noJobs));
    root.append(kitSection('Open'), cardList(of('open'), true, noJobs));
    root.append(kitSection('Locked'), cardList(locked.shown, false));
    if (locked.more > 0) root.append(kitEl('div', 'gnl-note', `and ${locked.more} more`));
    root.append(kitSection('Done'), kitEl('div', 'gnl-note', `${of('done').length} of ${current.length} jobs done`));
  }

  mountGnomletApp(APP_ID, (root, ctx) => {
    mounted = true;
    mountRoot = root;
    mountCtx = ctx;
    renderTimer = 0;
    render();
    return () => {
      mounted = false;
      mountRoot = null;
      mountCtx = null;
      root.replaceChildren();
    };
  });

  function open(): void {
    openGnomlet(APP_ID);
  }

  function close(): void {
    if (mounted && isGnomletOpen()) closeGnomlet();
  }

  deps.phone.addApp({
    id: APP_ID,
    label: 'Kerbside Exchange',
    icon: '📋',
    detail: () => {
      const snap = deps.quests.getJournal();
      const n = exchangeRows(snap.quests, snap.givers, snap.saves, snap.activeId).filter((r) => r.state === 'open').length;
      return `${n} open ${n === 1 ? 'job' : 'jobs'}`;
    },
    run: open,
  });

  let timer = 0;
  let sent = false;

  return {
    isOpen: () => mounted,
    open,
    close,
    update(dt: number): void {
      if (mounted) {
        renderTimer += dt;
        if (renderTimer >= 1) {
          renderTimer = 0;
          render();
        }
      }
      if (sent) return;
      timer += dt;
      if (timer < 2) return;
      timer = 0;
      if (allCityDone(deps.quests.getJournal().saves)) {
        sent = true;
        deps.unlock(CITY_FIXTURE_ACHIEVEMENT);
      }
    },
  };
}
