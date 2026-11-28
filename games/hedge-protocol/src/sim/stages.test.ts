import { describe, expect, it } from 'vitest';
import { STAGES, STAGE_ORDER } from './stages';
import { blocksMove, cellCenter, circleFree, isFloor, lineOfSight, parseGrid } from './grid';
import { GUARD, SECURITY_CAM } from '../config';
import type { Cell, GuardDef, StageDef, StageId, Vec2, World } from '../types';

const LEGEND = new Set(['.', ',', '_', '#', 'h', 'c', 'p', '~', 'b', 'D', '@', 'X', 'K', 'P', 'G', 'g', 'u']);
const DIRS: Cell[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SNEAK_STAGES: StageId[] = ['drain', 'patio', 'shed', 'greenhouse'];

const REQUIRED_MARKS: Record<StageId, string[]> = {
  drain: ['emerge', 'land', 'guardA', 'guardB', 'guardExit', 'overlook', 'player'],
  patio: ['player', 'lights'],
  shed: ['player', 'talkA', 'talkB', 'door', 'peek'],
  greenhouse: ['player', 'sodwell', 'troopA', 'troopB', 'troopC', 'hide'],
  pit: ['player', 'mower', 'sodwell', 'fence'],
};

const RADIO_CALLS: Partial<Record<StageId, string[]>> = {
  drain: ['drain-guards', 'drain-pebbles', 'drain-grass', 'drain-hide'],
  patio: ['patio-camera'],
  shed: ['shed-key', 'shed-door'],
  greenhouse: ['greenhouse-ration'],
};

function findChar(grid: string[], ch: string): Cell {
  for (let r = 0; r < grid.length; r++) {
    const c = grid[r].indexOf(ch);
    if (c >= 0) return [c, r];
  }
  throw new Error(`no '${ch}' in grid`);
}

function countChar(grid: string[], ch: string): number {
  return grid.reduce((n, row) => n + row.split(ch).length - 1, 0);
}

function tileAt(tiles: string[][], [c, r]: Cell): string {
  return tiles[r]?.[c] ?? '#';
}

/** A World-shaped object for the grid helpers (they read only tiles, cols and rows). */
function gridWorld(stage: StageDef): World {
  const { tiles, cols, rows } = parseGrid(stage);
  return { tiles, cols, rows } as unknown as World;
}

/** Points every 0.25 units along one guard route, including the last-to-first segment. */
function routeSamples(route: Cell[]): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < route.length; i++) {
    const a = cellCenter(route[i]);
    const b = cellCenter(route[(i + 1) % route.length]);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(len / 0.25));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
  }
  return out;
}

/** Breadth-first search over non-blocking cells; 'D' counts as passable only when passDoor is true. */
function reachable(stage: StageDef, goal: Cell, passDoor: boolean): boolean {
  const { tiles } = parseGrid(stage);
  const start = findChar(stage.grid, '@');
  const seen = new Set<string>([start.join(',')]);
  const queue: Cell[] = [start];
  while (queue.length > 0) {
    const [c, r] = queue.shift() as Cell;
    if (c === goal[0] && r === goal[1]) return true;
    for (const [dc, dr] of DIRS) {
      const next: Cell = [c + dc, r + dr];
      const ch = tileAt(tiles, next);
      if (blocksMove(ch) && !(passDoor && ch === 'D')) continue;
      const key = next.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push(next);
    }
  }
  return false;
}

/** Size of the largest group of connected cells showing the given tile. */
function largestPatch(stage: StageDef, ch: string): number {
  const { tiles, rows, cols } = parseGrid(stage);
  const seen = new Set<string>();
  let best = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (tiles[r][c] !== ch || seen.has(`${c},${r}`)) continue;
      let size = 0;
      const queue: Cell[] = [[c, r]];
      seen.add(`${c},${r}`);
      while (queue.length > 0) {
        const [x, y] = queue.shift() as Cell;
        size++;
        for (const [dc, dr] of DIRS) {
          const nx = x + dc, ny = y + dr;
          if (tileAt(tiles, [nx, ny]) !== ch || seen.has(`${nx},${ny}`)) continue;
          seen.add(`${nx},${ny}`);
          queue.push([nx, ny]);
        }
      }
      best = Math.max(best, size);
    }
  }
  return best;
}

function sightBetween(stage: StageDef, a: Cell, b: Cell): boolean {
  const pa = cellCenter(a), pb = cellCenter(b);
  return lineOfSight(gridWorld(stage), pa.x, pa.z, pb.x, pb.z);
}

describe('campaign stages', () => {
  it('lists the five stages in order, each under its own id', () => {
    expect(STAGE_ORDER).toEqual(['drain', 'patio', 'shed', 'greenhouse', 'pit']);
    for (const id of STAGE_ORDER) expect(STAGES[id].id).toBe(id);
  });

  for (const id of STAGE_ORDER) {
    describe(id, () => {
      const stage = STAGES[id];
      const parsed = parseGrid(stage);
      const { tiles } = parsed;

      it('has a well-formed grid', () => {
        const len = stage.grid[0].length;
        expect(stage.grid.length).toBeLessThanOrEqual(20);
        expect(len).toBeLessThanOrEqual(26);
        for (const row of stage.grid) expect(row.length).toBe(len);
        expect(countChar(stage.grid, '@')).toBe(1);
        expect(countChar(stage.grid, 'X')).toBe(1);
        for (const row of stage.grid) for (const ch of row) expect(LEGEND.has(ch), `char '${ch}'`).toBe(true);
        const last = stage.grid.length - 1;
        for (let c = 0; c < len; c++) {
          expect(['#', 'h']).toContain(stage.grid[0][c]);
          expect(['#', 'h']).toContain(stage.grid[last][c]);
        }
        for (let r = 0; r <= last; r++) {
          expect(['#', 'h']).toContain(stage.grid[r][0]);
          expect(['#', 'h']).toContain(stage.grid[r][len - 1]);
        }
      });

      it('puts the player mark on the @ cell', () => {
        expect(stage.marks.player).toEqual(findChar(stage.grid, '@'));
      });

      it('has every named mark on a valid cell', () => {
        for (const name of REQUIRED_MARKS[id]) {
          const cell = stage.marks[name];
          expect(cell, `mark ${name}`).toBeDefined();
          const ch = tileAt(tiles, cell);
          if (id === 'drain' && name === 'emerge') expect(ch, 'emerge').toBe('~');
          else if (id === 'shed' && name === 'door') expect(ch, 'door').toBe('D');
          else expect(isFloor(ch), `mark ${name} is '${ch}'`).toBe(true);
        }
      });

      it('has valid radio triggers on floor', () => {
        for (const trig of stage.radio) {
          expect(isFloor(tileAt(tiles, trig.at)), `radio ${trig.call}`).toBe(true);
          expect(trig.call.length).toBeGreaterThan(0);
        }
      });

      it('has guard routes on floor, walking straight lines', () => {
        const ids = new Set<string>();
        for (const g of stage.guards) {
          expect(ids.has(g.id), `duplicate ${g.id}`).toBe(false);
          ids.add(g.id);
          expect(g.route.length).toBeGreaterThan(0);
          for (const cell of g.route) expect(isFloor(tileAt(tiles, cell)), g.id).toBe(true);
          if (g.kind === 'camera') {
            expect(g.route.length, g.id).toBe(1);
            const [c, r] = g.route[0];
            const nextToWall = DIRS.some(([dc, dr]) => blocksMove(tileAt(tiles, [c + dc, r + dr])));
            expect(nextToWall, `${g.id} next to a wall`).toBe(true);
            continue;
          }
          for (let i = 0; i < g.route.length; i++) {
            const a = g.route[i];
            const b = g.route[(i + 1) % g.route.length];
            expect(a[0] === b[0] || a[1] === b[1], `${g.id} segment ${i} is straight`).toBe(true);
            const dc = Math.sign(b[0] - a[0]);
            const dr = Math.sign(b[1] - a[1]);
            let c = a[0];
            let r = a[1];
            while (c !== b[0] || r !== b[1]) {
              c += dc;
              r += dr;
              expect(isFloor(tileAt(tiles, [c, r])), `${g.id} floor at ${c},${r}`).toBe(true);
            }
          }
        }
      });

      if (stage.boss) {
        it('has no guards (boss stage)', () => {
          expect(stage.guards).toHaveLength(0);
        });
      }

      it('connects the player to the exit', () => {
        const exit = findChar(stage.grid, 'X');
        if (id === 'shed') {
          expect(reachable(stage, exit, true)).toBe(true);
          expect(reachable(stage, exit, false)).toBe(false);
          expect(reachable(stage, findChar(stage.grid, 'K'), false)).toBe(true);
        } else {
          expect(reachable(stage, exit, true)).toBe(true);
        }
      });
    });
  }

  describe('sneaking stages', () => {
    for (const id of SNEAK_STAGES) {
      describe(id, () => {
        const stage = STAGES[id];
        const { tiles } = parseGrid(stage);

        it('starts safe: no trooper or camera sees the start cell from its route', () => {
          const start = cellCenter(stage.marks.player);
          const world = gridWorld(stage);
          const bad: string[] = [];
          for (const g of stage.guards) {
            const isCam = g.kind === 'camera';
            const samples = isCam ? [cellCenter(g.route[0])] : routeSamples(g.route);
            const range = (isCam ? SECURITY_CAM.viewRange : GUARD.viewRange) + 0.5;
            for (const s of samples) {
              const d = Math.hypot(s.x - start.x, s.z - start.z);
              if (d < range && lineOfSight(world, s.x, s.z, start.x, start.z)) {
                bad.push(`${g.id} at (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`);
                break;
              }
            }
          }
          expect(bad).toEqual([]);
        });

        it('keeps every walking trooper route on walkable ground', () => {
          const world = gridWorld(stage);
          const bad: string[] = [];
          for (const g of stage.guards) {
            if (g.kind === 'camera') continue;
            for (const s of routeSamples(g.route)) {
              if (!circleFree(world, s.x, s.z, GUARD.radius)) {
                bad.push(`${g.id} at (${s.x.toFixed(2)}, ${s.z.toFixed(2)})`);
                break;
              }
            }
          }
          expect(bad).toEqual([]);
        });

        it('gives cover: at least 2 upturned pots and a tall-grass patch of 6 or more', () => {
          expect(countChar(stage.grid, 'u')).toBeGreaterThanOrEqual(2);
          expect(largestPatch(stage, 'g')).toBeGreaterThanOrEqual(6);
        });

        it('gives each walking trooper 3 to 6 waypoints, 1 to 3 s pauses and a look', () => {
          for (const g of stage.guards as GuardDef[]) {
            if (g.kind === 'camera') {
              expect(g.route.length, g.id).toBe(1);
              expect(g.sweep ?? 0.9, g.id).toBeGreaterThanOrEqual(0.5);
              expect(g.sweep ?? 0.9, g.id).toBeLessThanOrEqual(0.9);
              continue;
            }
            expect(g.route.length, g.id).toBeGreaterThanOrEqual(3);
            expect(g.route.length, g.id).toBeLessThanOrEqual(6);
            expect(g.pauses?.length, g.id).toBe(g.route.length);
            for (const p of g.pauses ?? []) {
              expect(p, g.id).toBeGreaterThanOrEqual(1);
              expect(p, g.id).toBeLessThanOrEqual(3);
            }
            expect((g.looks ?? []).some((y) => typeof y === 'number'), g.id).toBe(true);
          }
        });

        it('places pebbles and exactly one glaze ration', () => {
          expect(countChar(stage.grid, 'P')).toBeGreaterThanOrEqual(1);
          if (id !== 'drain') expect(countChar(stage.grid, 'G')).toBe(1);
        });

        it('has the radio calls the stage needs', () => {
          const calls = stage.radio.map((r) => r.call);
          for (const call of RADIO_CALLS[id] ?? []) expect(calls).toContain(call);
        });
      });
    }
  });

  it('makes the drain guards hold the pond landing in sight of each other and the land', () => {
    const s = STAGES.drain;
    expect(s.marks.guardB[0] - s.marks.guardA[0]).toBe(2);
    expect(s.marks.guardA[1]).toBe(s.marks.guardB[1]);
    expect(sightBetween(s, s.marks.guardA, s.marks.land)).toBe(true);
    expect(sightBetween(s, s.marks.guardB, s.marks.land)).toBe(true);
    expect(tileAt(parseGrid(s).tiles, s.marks.emerge)).toBe('~');
    const [ec, er] = s.marks.emerge;
    const [lc, lr] = s.marks.land;
    expect(Math.abs(ec - lc) + Math.abs(er - lr)).toBe(1);
  });

  it('places the shed talk cells two apart and the peek cell in sight of talkA', () => {
    const s = STAGES.shed;
    expect(s.marks.talkB[0]).toBe(s.marks.talkA[0]);
    expect(s.marks.talkB[1] - s.marks.talkA[1]).toBe(2);
    expect(sightBetween(s, s.marks.peek, s.marks.talkA)).toBe(true);
    const d = Math.abs(s.marks.peek[0] - s.marks.talkA[0]) + Math.abs(s.marks.peek[1] - s.marks.talkA[1]);
    expect(d).toBeGreaterThanOrEqual(4);
    expect(d).toBeLessThanOrEqual(6);
  });

  it('has exactly one locked door in the shed, and it is the marked door cell', () => {
    const s = STAGES.shed;
    expect(countChar(s.grid, 'D')).toBe(1);
    expect(findChar(s.grid, 'D')).toEqual(s.marks.door);
  });

  it('gives the pit arena at least 18 by 14 inner floor', () => {
    const s = STAGES.pit;
    expect(s.grid[0].length - 2).toBeGreaterThanOrEqual(18);
    expect(s.grid.length - 2).toBeGreaterThanOrEqual(14);
    expect(s.marks.mower[0]).toBe(10);
  });
});
