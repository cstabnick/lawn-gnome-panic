// Achievements: unlocks from the bus and the sim, shown in the UI. Catalog rows: packages/achievements/src/catalog.ts
// (ids homeward-*). Wiring: docs/roadmaps/homeward-gnome/E2-slice-polish.md (E2.3).
import { createAchievementTracker } from '@lawn/achievements';
import type { Bus, GameEvents } from './events';
import type { JobId, Sim } from './types';
import { JOB_IDS } from './types';
import { SETTLEMENTS } from './world/locations';

/** The bus events that can unlock or progress an achievement. */
export type AchievementEvent = 'delivered' | 'tipped' | 'zipArrived' | 'dayPhase' | 'rested';

export interface AchievementActions {
  unlock: string[];
  increment: string[];
}

/** Zip-line riders carrying at least this much (kg) earn Down the Line. */
const ZIP_MASS_MIN = 10;

/**
 * Which achievements an event earns, given the sim as it is after the event. Pure except for one
 * bookkeeping step: a delivery records story[`day_${jobId}`] = day (and a night start records
 * story.nightOn), which the Home Before Dark check reads on the next rest.
 */
export function achievementsFor<K extends AchievementEvent>(
  event: K,
  payload: GameEvents[K],
  sim: Sim,
): AchievementActions {
  const out: AchievementActions = { unlock: [], increment: [] };
  const w = sim.world;
  const story = w.story;

  switch (event) {
    case 'delivered': {
      const r = payload as GameEvents['delivered'];
      const jobId: JobId = r.jobId;
      story[`day_${jobId}`] = w.day;
      out.unlock.push('homeward-signed-for');
      // Every sack dry (soak 0) and in perfect condition (1).
      if (jobId === 'd1' && r.soakMax === 0 && r.condition >= 1) out.unlock.push('homeward-dry-seed');
      // The clay jars arrive whole, and a rain or drizzle has fallen today before this moment.
      const wetToday = w.weather.spells.some(
        (s) => (s.kind === 'rain' || s.kind === 'drizzle') && s.start <= w.clock,
      );
      if (jobId === 'd3' && r.condition >= 1 && wetToday) out.unlock.push('homeward-steady-hands');
      break;
    }
    case 'tipped': {
      const { pieceId } = payload as GameEvents['tipped'];
      const piece = w.pieces.find((p) => p.id === pieceId);
      if (piece?.origin === 'mine') out.increment.push('homeward-well-trodden');
      break;
    }
    case 'zipArrived': {
      const { mass } = payload as GameEvents['zipArrived'];
      if (mass >= ZIP_MASS_MIN) out.unlock.push('homeward-down-the-line');
      break;
    }
    case 'dayPhase': {
      const { phase } = payload as GameEvents['dayPhase'];
      if (phase === 'night') story.nightOn = w.day;
      break;
    }
    case 'rested': {
      // All five of yesterday's deliveries, no night walk yesterday, and resting at the Pothouse now.
      const prev = w.day - 1;
      const allDone = JOB_IDS.every((j) => story[`day_${j}`] === prev);
      const atPothouse = inSettlement(sim, 'pothouse');
      if (prev >= 1 && allDone && story.nightOn !== prev && atPothouse) out.unlock.push('homeward-before-dark');
      break;
    }
  }
  return out;
}

function inSettlement(sim: Sim, id: keyof typeof SETTLEMENTS): boolean {
  const s = SETTLEMENTS[id];
  const [x, , z] = sim.carrier.pos;
  const dx = x - s.at[0];
  const dz = z - s.at[1];
  return dx * dx + dz * dz <= s.r * s.r;
}

export function createAchievements(bus: Bus, sim: Sim, ui: HTMLElement): void {
  // The tracker takes only `ui` (TrackerOptions); the game id lives on each catalog row.
  const tr = createAchievementTracker({ ui });

  const apply = (acts: AchievementActions): void => {
    for (const id of acts.unlock) void tr.unlock(id);
    for (const id of acts.increment) void tr.increment(id);
  };

  bus.on('delivered', (p) => apply(achievementsFor('delivered', p, sim)));
  bus.on('tipped', (p) => apply(achievementsFor('tipped', p, sim)));
  bus.on('zipArrived', (p) => apply(achievementsFor('zipArrived', p, sim)));
  bus.on('dayPhase', (p) => apply(achievementsFor('dayPhase', p, sim)));
  bus.on('rested', (p) => apply(achievementsFor('rested', p, sim)));
}
