// The race field: the running order (player, rivals and online racers), the field size, rivals who have finished and the
// rival taunts. moved verbatim from objectivesRace.ts (epic 8).
import { TAUNT_GAP, type RaceRunState } from './state';

/**
 * Running order, first place first. Finished drivers come first, by finish time; everyone still running follows by
 * distance along the lap (furthest first).
 */
export function rankRacers(entries: { id: string; dist: number; finishedAt: number | null }[]): string[] {
  const done = entries.filter((e) => e.finishedAt !== null).sort((a, b) => (a.finishedAt as number) - (b.finishedAt as number));
  const running = entries.filter((e) => e.finishedAt === null).sort((a, b) => b.dist - a.dist);
  return [...done, ...running].map((e) => e.id);
}

export function place(s: RaceRunState): { p: number; order: string[] } {
  const entries = [
    { id: 'player', dist: s.pDist, finishedAt: s.pFinishedAt },
    ...s.rivals.map((r, i) => ({ id: String(i), dist: r.dist, finishedAt: r.finishedAt })),
    ...(s.opts.others?.() ?? []).map((o) => ({ id: 'o:' + o.id, dist: o.dist, finishedAt: o.finishedAt })),
  ];
  const order = rankRacers(entries);
  return { p: order.indexOf('player') + 1, order };
}

export function fieldSize(s: RaceRunState): number {
  return s.n + (s.opts.others?.().length ?? 0) + 1;
}

export function rivalsFinished(s: RaceRunState): number {
  return s.rivals.filter((r) => r.finishedAt !== null).length;
}

export function taunts(s: RaceRunState): void {
  s.rivals.forEach((r, i) => {
    const ahead = r.dist > s.pDist;
    if (s.prevAhead[i] !== undefined && ahead !== s.prevAhead[i] && s.raceTime - s.lastTaunt >= TAUNT_GAP && r.def.taunts.length > 0) {
      const line = r.def.taunts[Math.floor(Math.random() * r.def.taunts.length)];
      s.say(`${r.def.name}: "${line}"`);
      s.lastTaunt = s.raceTime;
    }
    s.prevAhead[i] = ahead;
  });
}
