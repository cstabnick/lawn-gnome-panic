import { describe, expect, it, vi } from 'vitest';
import type { HodSlotId, HodSlots, ItemStack, LooseItem, Piece, PieceKind, Sim, Terrain, WorldState } from '../types';
import { PIECES } from '../config';

// The hod (R1) and the drop (R7) are other workers' modules; these minimal versions keep the test independent of them.
vi.mock('./load', () => ({
  takeItem: (h: HodSlots, slot: HodSlotId, count = 1): ItemStack | null => {
    const s = h[slot];
    if (!s || s.count < count) return null;
    s.count -= count;
    const out: ItemStack = { ...s, count };
    if (s.count === 0) h[slot] = null;
    return out;
  },
  putFirstFit: (h: HodSlots, s: ItemStack): boolean => {
    const order: HodSlotId[] = ['low', 'mid', 'high', 'hookL', 'hookR', 'hands'];
    const free = order.find((k) => h[k] === null);
    if (!free) return false;
    h[free] = { ...s };
    return true;
  },
}));
vi.mock('./fall', () => ({
  dropLoose: (sim: Sim, s: ItemStack, x: number, z: number, y: number): void => {
    const item: LooseItem = { id: 'l' + sim.world.loose.length, stack: s, pos: [x, y, z], vel: [0, 0], lost: false };
    sim.world.loose.push(item);
  },
}));

import {
  isBroken, newPieceId, nearestPiece, piecePath, pieceDeckAt, repairPiece, salvagePiece, tipPiece, weatherDay,
  wearOnUse, wearStage,
} from './pieces';

const emptyHod = (): HodSlots => ({ low: null, mid: null, high: null, hookL: null, hookR: null, hands: null });

function piece(kind: PieceKind, a: Piece['a'], b?: Piece['b'], over: Partial<Piece> = {}): Piece {
  return {
    id: 'p' + kind, kind, loc: 'soaks', a, b, rot: 0, wear: PIECES[kind].wear, builtDay: 1,
    by: { id: 'me', name: 'Me' }, origin: 'mine', tips: 0, ...over,
  };
}

function world(pieces: Piece[]): WorldState {
  return {
    v: 1, seed: 1, day: 1, clock: 0, weather: { spells: [], wind: [0, 0] }, wetness: [], pieces, loose: [],
    jobs: { active: null, takenAt: 0, takenDay: 0, done: {} }, trust: {} as WorldState['trust'],
    carrier: {} as WorldState['carrier'], pathRepair: { bank1: 0, bank2: 0, bank3: 0 }, rationDay: 0, story: {},
    stats: { built: 0, tipsGot: 0, falls: 0, acorns: 0, delivered: 0 },
  } as unknown as WorldState;
}

function sim(w: WorldState, hod: HodSlots = emptyHod()): Sim {
  return { world: w, carrier: { hod }, rng: 7, t: 0 } as unknown as Sim;
}

const terrain = { heightAt: () => 0 } as unknown as Terrain;

describe('pieceDeckAt', () => {
  it('puts a plank deck at the lerped height plus 0.05 inside the half width', () => {
    const p = piece('plank', [0, 1, 0], [4, 1, 0]);
    const hit = pieceDeckAt([p], 2, 0.1, 0);
    expect(hit?.piece).toBe(p);
    expect(hit?.y).toBeCloseTo(1.05, 6);
    expect(pieceDeckAt([p], 2, 0.3, 0)).toBeNull();
    expect(pieceDeckAt([p], 5, 0, 0)).toBeNull();
  });

  it('sags a rope bridge in the middle by 0.06 * span', () => {
    const p = piece('ropeBridge', [0, 2, 0], [12, 2, 0]);
    expect(pieceDeckAt([p], 6, 0, 0)?.y).toBeCloseTo(2 - 0.06 * 12, 6);
    const t = 0.5 / 12;
    expect(pieceDeckAt([p], 0.5, 0, 0)?.y).toBeCloseTo(2 - 0.06 * 12 * 4 * t * (1 - t), 6);
  });

  it('gives a stone deck only within 0.45 of a stone centre', () => {
    const p = piece('stones', [0, 0, 0], [6, 0, 0]);
    expect(pieceDeckAt([p], 3, 0, 0)?.y).toBeCloseTo(0, 6);
    expect(pieceDeckAt([p], 1, 0.2, 0)).not.toBeNull();
    expect(pieceDeckAt([p], 2, 0, 0)).toBeNull();
    expect(pieceDeckAt([p], 3, 0.5, 0)).toBeNull();
  });

  it('ignores broken pieces', () => {
    const p = piece('plank', [0, 1, 0], [4, 1, 0], { wear: 0 });
    expect(pieceDeckAt([p], 2, 0, 0)).toBeNull();
  });
});

describe('wear', () => {
  it('costs 0.1 + 0.2 * r per use (0.3 at r 1)', () => {
    const p = piece('plank', [0, 0, 0], [1, 0, 0], { wear: 1 });
    wearOnUse(p, 1);
    expect(p.wear).toBeCloseTo(0.7, 6);
  });

  it('stages: 100 % is 0, 40 % is 1, 0 is 2', () => {
    expect(wearStage(piece('plank', [0, 0, 0], undefined, { wear: 40 }))).toBe(0);
    expect(wearStage(piece('plank', [0, 0, 0], undefined, { wear: 16 }))).toBe(1);
    expect(wearStage(piece('plank', [0, 0, 0], undefined, { wear: 0 }))).toBe(2);
    expect(isBroken(piece('plank', [0, 0, 0], undefined, { wear: 0 }))).toBe(true);
  });

  it('weathers double in rain and half for well-loved pieces', () => {
    const clear = world([piece('plank', [0, 0, 0], undefined, { wear: 40 })]);
    weatherDay(clear, false);
    expect(clear.pieces[0].wear).toBeCloseTo(38, 6);
    const rainy = world([piece('plank', [0, 0, 0], undefined, { wear: 40 })]);
    weatherDay(rainy, true);
    expect(rainy.pieces[0].wear).toBeCloseTo(36, 6);
    const loved = world([piece('plank', [0, 0, 0], undefined, { wear: 40, tips: 5 })]);
    weatherDay(loved, true);
    expect(loved.pieces[0].wear).toBeCloseTo(38, 6);
  });
});

describe('tipPiece', () => {
  it('tips once per day per side', () => {
    const w = world([piece('plank', [0, 0, 0], [1, 0, 0], { origin: 'shared' })]);
    expect(tipPiece(w, 'pplank', 'me')).toBe(true);
    expect(tipPiece(w, 'pplank', 'me')).toBe(false);
    expect(tipPiece(w, 'pplank', 'npc')).toBe(true);
    expect(tipPiece(w, 'pplank', 'npc')).toBe(false);
    expect(w.pieces[0].tips).toBe(2);
    expect(w.stats.tipsGot).toBe(0);
    w.day = 2;
    expect(tipPiece(w, 'pplank', 'me')).toBe(true);
  });

  it('counts an NPC tip on my own piece as tipsGot', () => {
    const w = world([piece('plank', [0, 0, 0], [1, 0, 0])]);
    expect(tipPiece(w, 'pplank', 'npc')).toBe(true);
    expect(w.stats.tipsGot).toBe(1);
  });
});

describe('repairPiece', () => {
  it('restores 50 % of the max using the cheapest cost material', () => {
    const hod = emptyHod();
    hod.low = { kind: 'plank', count: 2, condition: 1, soak: 0 };
    const w = world([piece('plank', [0, 0, 0], undefined, { wear: 10 })]);
    expect(repairPiece(sim(w, hod), 'pplank')).toBe(true);
    expect(w.pieces[0].wear).toBeCloseTo(10 + PIECES.plank.wear * 0.5, 6);
    expect(hod.low?.count).toBe(1);
  });

  it('caps at the max and refuses a sound piece', () => {
    const hod = emptyHod();
    hod.low = { kind: 'plank', count: 2, condition: 1, soak: 0 };
    const w = world([piece('plank', [0, 0, 0], undefined, { wear: 35 })]);
    repairPiece(sim(w, hod), 'pplank');
    expect(w.pieces[0].wear).toBe(PIECES.plank.wear);
    expect(repairPiece(sim(w, hod), 'pplank')).toBe(false);
  });
});

describe('salvagePiece', () => {
  it('gives a broken ladder back as 1 plank and removes it', () => {
    const hod = emptyHod();
    const w = world([piece('ladder', [0, 0, 0], [0, 3, 0], { wear: 0 })]);
    expect(salvagePiece(sim(w, hod), terrain, 'pladder')).toBe(true);
    expect(hod.low).toEqual({ kind: 'plank', count: 1, condition: 1, soak: 0 });
    expect(w.pieces).toHaveLength(0);
  });

  it('refuses a piece that is not broken', () => {
    const w = world([piece('ladder', [0, 0, 0], [0, 3, 0])]);
    expect(salvagePiece(sim(w), terrain, 'pladder')).toBe(false);
    expect(w.pieces).toHaveLength(1);
  });
});

describe('small helpers', () => {
  it('nearestPiece picks the closest segment within the radius', () => {
    const near = piece('plank', [0, 0, 0], [10, 0, 0]);
    const far = piece('path', [0, 0, 5], [10, 0, 5], { id: 'far' });
    expect(nearestPiece([near, far], 5, 1, 2)).toBe(near);
    expect(nearestPiece([near, far], 5, 1, 0.5)).toBeNull();
    expect(nearestPiece([near, far], 5, 1, 2, (p) => p.id === 'far')).toBeNull();
  });

  it('piecePath gives 9 points along the span, sagging a rope bridge', () => {
    const pts = piecePath(piece('ropeBridge', [0, 2, 0], [12, 2, 0]));
    expect(pts).toHaveLength(9);
    expect(pts[0]).toEqual([0, 2, 0]);
    expect(pts[8][0]).toBeCloseTo(12, 6);
    expect(pts[4][1]).toBeCloseTo(2 - 0.06 * 12, 6);
  });

  it('newPieceId makes p + 8 base-36 characters', () => {
    const id = newPieceId(sim(world([])));
    expect(id).toMatch(/^p[0-9a-z]{8}$/);
  });
});
