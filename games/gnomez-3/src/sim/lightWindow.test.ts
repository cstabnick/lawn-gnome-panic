import { describe, expect, it } from 'vitest';
import { lightAgents } from './lightWindow';
import type { SharedWorld } from './sharedWorld';
import type { ChunkSummary } from '../world/stream/types';
import { CHUNK, chunkIdOf } from '../world/stream/types';

const REGIONS = 2;

function summary(id: number, p: Partial<ChunkSummary> = {}): ChunkSummary {
  return {
    id, humans: 0, zombies: 0, infected: 0, deer: 0, wolves: 0, boars: 0,
    food: 0, water: 0, gear: 0, factions: [], lastSweep: 0, touched: true, ...p,
  };
}

// Only store.summary, seed and regions are read by lightAgents.
function fakeWorld(s: ChunkSummary, seed = 1234): SharedWorld {
  return { store: { summary: () => ({ ...s }) }, seed, regions: REGIONS } as unknown as SharedWorld;
}

// Metres for the centre of chunk (cx, cy): world tile = metres / 2, chunk = tile / CHUNK.
const cxMetres = (cx: number) => cx * CHUNK * 2 + CHUNK;
const cyMetres = (cy: number) => cy * CHUNK * 2 + CHUNK;

const mixed = summary(chunkIdOf(0, 0, REGIONS), { humans: 5, zombies: 3, infected: 2, deer: 4, wolves: 1, boars: 2 });

describe('lightAgents', () => {
  it('is deterministic for the same arguments', () => {
    const w = fakeWorld(mixed);
    const a = lightAgents(w, 42, cxMetres(0), cyMetres(0), 80);
    const b = lightAgents(w, 42, cxMetres(0), cyMetres(0), 80);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
  });

  it('respects max and the 24 cap', () => {
    const w = fakeWorld(mixed);
    expect(lightAgents(w, 0, cxMetres(0), cyMetres(0), 80, 5).length).toBe(5);
    expect(lightAgents(w, 0, cxMetres(0), cyMetres(0), 80, 0)).toEqual([]);
    expect(lightAgents(w, 0, cxMetres(0), cyMetres(0), 80).length).toBeLessThanOrEqual(24);
    expect(lightAgents(w, 0, cxMetres(0), cyMetres(0), 80, 100).length).toBeLessThanOrEqual(24);
  });

  it('returns nothing for an empty summary', () => {
    expect(lightAgents(fakeWorld(summary(chunkIdOf(0, 0, REGIONS))), 0, cxMetres(0), cyMetres(0), 80)).toEqual([]);
  });

  it('keeps spawn positions inside the radius at an epoch start', () => {
    const radius = 50;
    const agents = lightAgents(fakeWorld(mixed), 60, cxMetres(0), cyMetres(0), radius);
    expect(agents.length).toBeGreaterThan(0);
    for (const a of agents) {
      // tick 60 is an epoch start (30 ticks per epoch), so x/z are the spawn points.
      const d = Math.hypot(a.x - cxMetres(0), a.z - cyMetres(0));
      expect(d).toBeLessThanOrEqual(radius + 1e-9);
    }
  });

  it('moves agents between ticks of one epoch at 0.4-1.2 m/s', () => {
    const w = fakeWorld(mixed);
    const t0 = lightAgents(w, 30, cxMetres(0), cyMetres(0), 80);
    const t10 = lightAgents(w, 40, cxMetres(0), cyMetres(0), 80);
    expect(t0.length).toBe(t10.length);
    for (let i = 0; i < t0.length; i++) {
      const a = t0[i], b = t10[i];
      expect(a.uid).toBe(b.uid);
      expect(a.vx).toBe(b.vx);
      expect(a.vz).toBe(b.vz);
      const speed = Math.hypot(a.vx, a.vz);
      expect(speed).toBeGreaterThanOrEqual(0.4 - 1e-9);
      expect(speed).toBeLessThanOrEqual(1.2 + 1e-9);
      expect(b.x - a.x).toBeCloseTo(a.vx * 10, 9);
      expect(b.z - a.z).toBeCloseTo(a.vz * 10, 9);
    }
    expect(t10[0].x).not.toBe(t0[0].x);
  });

  it('re-seeds on the next epoch', () => {
    const w = fakeWorld(mixed);
    const e0 = lightAgents(w, 0, cxMetres(0), cyMetres(0), 80);
    const e1 = lightAgents(w, 30, cxMetres(0), cyMetres(0), 80);
    expect(e0.map((a) => a.uid)).toEqual(e1.map((a) => a.uid));
    expect(e0).not.toEqual(e1);
    expect(e0[0].vx !== e1[0].vx || e0[0].vz !== e1[0].vz).toBe(true);
  });

  it('uses synthetic uids and the fixed fields', () => {
    const agents = lightAgents(fakeWorld(mixed), 0, cxMetres(0), cyMetres(0), 80);
    agents.forEach((a, i) => {
      expect(a.uid).toBe(0x70000000 + i);
      expect(a.ctrl).toBe(0);
      expect(a.hp).toBe(100);
      expect(a.state).toBe(0);
      expect(a.faction).toBe(-1);
      expect(a.sub).toBe(0);
      expect([1, 2, 3]).toContain(a.kind);
    });
  });
});
