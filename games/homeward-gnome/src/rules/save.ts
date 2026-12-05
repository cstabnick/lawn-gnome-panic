// New world and sim (real), save and load. Stub until R18 for saveWorld, loadWorld, mergeWorlds (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Builder, Sim, Terrain, Vec3, WorldState } from '../types';
import { DAY_LEN } from '../config';
import { SPAWN } from '../world/locations';
import { emptyWetness } from './wet';
import { emptyHod } from './load';
import { initEnv } from './weather';
import { initNpcs } from './npcs';

export function newWorld(seed: number): WorldState {
  return {
    v: 1, seed, day: 1, clock: 0, weather: { spells: [{ kind: 'clear', start: 0, end: DAY_LEN }], wind: [0, 0.2] },
    wetness: emptyWetness(), pieces: [], loose: [],
    jobs: { active: null, takenAt: 0, takenDay: 0, done: {} },
    trust: { pothouse: 1, sodbrush: 0, spillford: 0, cobblestair: 0 },
    carrier: { pos: [SPAWN.soaks.at[0], 0, SPAWN.soaks.at[1]], stamina: 100, weariness: 0, chips: 0, hod: emptyHod(), oilcloth: false },
    pathRepair: { bank1: 0, bank2: 0, bank3: 0 }, rationDay: 0, story: {},
    stats: { built: 0, tipsGot: 0, falls: 0, acorns: 0, delivered: 0 },
  };
}
export function newSim(world: WorldState, t: Terrain, me: Builder): Sim {
  const w = world.carrier;
  const pos: Vec3 = [w.pos[0], t.heightAt(w.pos[0], w.pos[2]), w.pos[2]];
  return {
    world,
    carrier: {
      pos, vel: [0, 0, 0], facing: SPAWN.soaks.facing, yawRate: 0, accel: 0, tilt: [0, 0], tiltVel: [0, 0], zone: 'steady',
      stamina: w.stamina, weariness: w.weariness, chips: w.chips, hod: w.hod, oilcloth: w.oilcloth, hodOn: true,
      mode: 'walk', modeT: 0, stumbleT: 0, climb: null, sink: 0, stepUp: null, fallDir: [0, 0], fallFrom: 0,
      lastSafe: [...pos], respawn: null, lean: 0, brace: false, hurry: false, movingS: 0,
    },
    env: initEnv(world), build: { open: false, kind: null, ghost: null, progress: -1, ack: { open: 0, rotate: 0, confirm: 0, cancel: 0 }, rot: 0 },
    npcs: initNpcs(world), prompt: null, onPiece: null, ack: { interact: 0, setDown: 0, eat: 0 },
    paused: false, god: false, rng: (world.seed ^ 0x9e3779b9) | 0, t: 0, me,
  };
}
export function saveWorld(sim: Sim): string { return JSON.stringify(sim.world); }
export function loadWorld(_text: string | null, _t: Terrain): WorldState | null { return null; }
export function mergeWorlds(local: WorldState, _remote: WorldState): WorldState { return local; }
