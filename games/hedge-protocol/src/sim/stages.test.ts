import { describe, expect, it } from 'vitest';
import { STAGES, STAGE_ORDER } from './stages';
import { blocksMove, cellCenter, isFloor, lineOfSight, parseGrid } from './grid';
import type { Cell, StageDef, StageId, World } from '../types';

const LEGEND = new Set(['.', ',', '_', '#', 'h', 'c', 'p', '~', 'b', 'D', '@', 'X', 'K', 'P', 'G']);
const DIRS: Cell[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const REQUIRED_MARKS: Record<StageId, string[]> = {
  drain: ['emerge', 'land', 'guardA', 'guardB', 'guardExit', 'overlook', 'player'],
  patio: ['player', 'lights'],
  shed: ['player', 'talkA', 'talkB', 'door', 'peek'],
  greenhouse: ['player', 'sodwell', 'troopA', 'troopB', 'troopC', 'hide'],
  pit: ['player', 'mower', 'sodwell', 'fence'],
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

function sightBetween(stage: StageDef, a: Cell, b: Cell): boolean {
  const parsed = parseGrid(stage);
  const world = { tiles: parsed.tiles, cols: parsed.cols, rows: parsed.rows } as unknown as World;
  const pa = cellCenter(a), pb = cellCenter(b);
  return lineOfSight(world, pa.x, pa.z, pb.x, pb.z);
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

  it('gives the pit arena at least 18 by 14 inner floor', () => {
    const s = STAGES.pit;
    expect(s.grid[0].length - 2).toBeGreaterThanOrEqual(18);
    expect(s.grid.length - 2).toBeGreaterThanOrEqual(14);
    expect(s.marks.mower[0]).toBe(10);
  });
});
