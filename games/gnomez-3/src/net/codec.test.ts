import { describe, it, expect } from 'vitest';
import { packAgents, unpackAgents, snapToWorld, worldToSnap, vehicleToWire, vehicleFromWire } from './codec';
import type { WorldAgent } from './protocol';
import type { AgentSnap } from '../game/types';
import type { Vehicle } from '../game/vehicles';

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function randomAgent(r: () => number): WorldAgent {
  return {
    uid: Math.floor(r() * 0xffffffff),
    kind: Math.floor(r() * 256),
    sub: Math.floor(r() * 256),
    folk: Math.floor(r() * 256),
    x: r() * 4000,
    z: r() * 4000,
    vx: (r() - 0.5) * 20,
    vz: (r() - 0.5) * 20,
    hp: Math.floor(r() * 256),
    state: Math.floor(r() * 256),
    infection: Math.floor(r() * 256),
    faction: Math.floor(r() * 10) - 1,
    ctrl: Math.floor(r() * 256),
  };
}

describe('packAgents / unpackAgents', () => {
  it('round-trips 200 random agents within f32 and cm/s precision', () => {
    const r = rng(42);
    const src = Array.from({ length: 200 }, () => randomAgent(r));
    const packed = packAgents(src);
    const out = unpackAgents(packed, 200);
    expect(out).toHaveLength(200);
    for (let i = 0; i < 200; i++) {
      const a = src[i];
      const b = out[i];
      expect(b.uid).toBe(a.uid);
      expect(b.kind).toBe(a.kind);
      expect(b.sub).toBe(a.sub);
      expect(b.folk).toBe(a.folk);
      expect(b.hp).toBe(a.hp);
      expect(b.state).toBe(a.state);
      expect(b.infection).toBe(a.infection);
      expect(b.faction).toBe(a.faction);
      expect(b.ctrl).toBe(a.ctrl);
      expect(Math.abs(b.x - a.x)).toBeLessThan(1e-3);
      expect(Math.abs(b.z - a.z)).toBeLessThan(1e-3);
      expect(Math.abs(b.vx - a.vx)).toBeLessThanOrEqual(0.005 + 1e-9);
      expect(Math.abs(b.vz - a.vz)).toBeLessThanOrEqual(0.005 + 1e-9);
    }
  });

  it('encodes faction -1 and 3 and decodes them back', () => {
    const base = randomAgent(rng(1));
    const out = unpackAgents(packAgents([{ ...base, faction: -1 }, { ...base, faction: 3 }, { ...base, faction: 300 }]), 3);
    expect(out.map((g) => g.faction)).toEqual([-1, 3, -1]);
  });

  it('clamps vx and vz beyond the i16 cm/s range', () => {
    const base = randomAgent(rng(2));
    const out = unpackAgents(packAgents([{ ...base, vx: 1000, vz: -1000 }]), 1);
    expect(out[0].vx).toBeCloseTo(327.67, 5);
    expect(out[0].vz).toBeCloseTo(-327.67, 5);
  });

  it('returns at most n records when n is smaller than the packed count', () => {
    const r = rng(3);
    const packed = packAgents(Array.from({ length: 10 }, () => randomAgent(r)));
    expect(unpackAgents(packed, 4)).toHaveLength(4);
    expect(unpackAgents(packed, 0)).toHaveLength(0);
    expect(unpackAgents(packed, -5)).toHaveLength(0);
  });

  it('never reads past the data when n is larger than the packed count', () => {
    const r = rng(4);
    const packed = packAgents(Array.from({ length: 3 }, () => randomAgent(r)));
    expect(unpackAgents(packed, 50)).toHaveLength(3);
  });

  it('handles an empty list', () => {
    expect(packAgents([])).toBe('');
    expect(unpackAgents('', 5)).toEqual([]);
  });

  it('returns [] for garbage input', () => {
    expect(unpackAgents('!!!not base64!!!', 3)).toEqual([]);
    expect(unpackAgents('abc', 3)).toEqual([]); // not a whole base64 group
    expect(unpackAgents('AAAA', 3)).toHaveLength(0); // 3 bytes, less than one record
  });
});

describe('snapToWorld / worldToSnap', () => {
  it('are inverses for a non-zero origin', () => {
    const snap: AgentSnap = {
      uid: 7, kind: 2, sub: 1, folk: 0, x: 12.5, y: -3.25, vx: 0.5, vy: -1,
      hp: 90, state: 4, infection: 0, faction: 2, ctrl: 1,
    };
    const w = snapToWorld(snap, 100, 40);
    expect(w.x).toBe(200 + 12.5);
    expect(w.z).toBe(80 - 3.25);
    expect(w.vx).toBe(0.5);
    expect(w.vz).toBe(-1);
    expect(worldToSnap(w, 100, 40)).toEqual(snap);
  });
});

describe('vehicleToWire / vehicleFromWire', () => {
  it('round-trips a vehicle with a non-zero origin', () => {
    const v: Vehicle = {
      id: 9, kind: 'golf-cart', x: 5, y: 0.3, z: 11, yaw: 1.2,
      qx: 0, qy: 0.5, qz: 0, qw: 0.8660254, speed: 4.5, hp: 0.7, fuel: 0.4,
      wreck: false, driver: 12, tint: 0x44aa22, wheelSpin: 1.5, steerVis: -0.25, noiseT: 3,
    };
    const w = vehicleToWire(v, 30, 60);
    expect(w.x).toBe(60 + 5);
    expect(w.z).toBe(120 + 11);
    expect(w.y).toBe(0.3);
    expect(w.wreck).toBe(0);
    const back = vehicleFromWire(w, 30, 60);
    expect(back).toEqual({ ...v, noiseT: 0 });
  });

  it('maps wreck true to 1 and back to true', () => {
    const v = {
      id: 1, kind: 'hoa-van', x: 0, y: 0, z: 0, yaw: 0, qx: 0, qy: 0, qz: 0, qw: 1,
      speed: 0, hp: 0.1, fuel: 0, wreck: true, driver: -1, tint: 0, wheelSpin: 0, steerVis: 0, noiseT: 0,
    } as Vehicle;
    const w = vehicleToWire(v, 0, 0);
    expect(w.wreck).toBe(1);
    expect(vehicleFromWire(w, 0, 0).wreck).toBe(true);
  });
});
