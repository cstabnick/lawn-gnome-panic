// E11.3b: ambient ghost agents for light windows (a window the host runs no kernel for). Pure: the same arguments always
// give the same agents, so every peer that asks gets the same crowd. Built only from the chunk store's summary; the uids
// are synthetic (0x70000000 + index), never real kernel uids.
import type { LightAgents } from '../net/api';
import type { WorldAgent } from '../net/protocol';
import { CHUNK, chunkIdOf } from '../world/stream/types';

const CAP = 24;
const EPOCH_TICKS = 30;
const UID_BASE = 0x70000000;
const KIND_HUMAN = 1, KIND_ZOMBIE = 2, KIND_ANIMAL = 3;

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function epochSeed(seed: number, chunk: number, epoch: number): number {
  let h = (seed | 0) ^ Math.imul(chunk + 1, 0x9e3779b1) ^ Math.imul(epoch + 1, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  return (h ^ (h >>> 15)) >>> 0;
}

export const lightAgents: LightAgents = (shared, tick, wx, wz, radiusM, max) => {
  const cap = Math.min(max ?? CAP, CAP);
  if (!(cap > 0)) return [];
  const tileX = Math.floor(wx / 2), tileZ = Math.floor(wz / 2);
  const cx = Math.floor(tileX / CHUNK), cy = Math.floor(tileZ / CHUNK);
  const id = chunkIdOf(cx, cy, shared.regions);
  const s = shared.store.summary(id);
  const humans = s.humans, zombies = s.zombies + s.infected;
  const animals = s.deer + s.wolves + s.boars;
  const total = humans + zombies + animals;
  if (!(total > 0)) return [];

  const n = Math.min(cap, total);
  const epoch = Math.floor(tick / EPOCH_TICKS);
  const dt = tick - epoch * EPOCH_TICKS; // whole seconds since the epoch started
  const rng = mulberry32(epochSeed(shared.seed, id, epoch));
  const R = Math.max(0, radiusM);
  const out: WorldAgent[] = [];
  for (let i = 0; i < n; i++) {
    const pick = rng() * total;
    const ang = rng() * Math.PI * 2;
    const rad = R * Math.sqrt(rng());
    const heading = rng() * Math.PI * 2;
    const speed = 0.4 + rng() * 0.8;
    const kind = pick < humans ? KIND_HUMAN : pick < humans + zombies ? KIND_ZOMBIE : KIND_ANIMAL;
    const ex = wx + Math.cos(ang) * rad, ez = wz + Math.sin(ang) * rad;
    const vx = Math.cos(heading) * speed, vz = Math.sin(heading) * speed;
    out.push({
      uid: UID_BASE + i, kind, sub: 0, folk: 0,
      x: ex + vx * dt, z: ez + vz * dt, vx, vz,
      hp: 100, state: 0, infection: 0, faction: -1, ctrl: 0,
    });
  }
  return out;
};
