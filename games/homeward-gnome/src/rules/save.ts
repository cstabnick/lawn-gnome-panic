// New world and sim (real), save and load. Stub until R18 for saveWorld, loadWorld, mergeWorlds (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Builder, Grade, JobId, Piece, PieceKind, Sim, SettlementId, Terrain, Vec3, WorldState } from '../types';
import { PIECE_KINDS } from '../types';
import { DAY_LEN, WET_D, WET_W } from '../config';
import { SPAWN } from '../world/locations';
import { emptyWetness } from './wet';
import { emptyHod } from './load';
import { initEnv } from './weather';
import { initNpcs } from './npcs';
import { placeQuery, validatePlacement } from './place';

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

const WET_SCALE = 20;          // wetness is saved as integers of 1/20
/** Deck pieces sit on the ground: a stored height far from the terrain means the piece was floating. */
const DECK_KINDS: readonly PieceKind[] = ['plank', 'plankBridge', 'path'];
const FLOAT_TOL = 0.5;
const GRADE_RANK: Record<Grade, number> = { thanks: 1, manyThanks: 2, hatOff: 3 };
const SETTLEMENTS: SettlementId[] = ['pothouse', 'sodbrush', 'spillford', 'cobblestair'];

export function saveWorld(sim: Sim): string {
  const c = sim.carrier;
  const w = sim.world;
  w.carrier = {
    pos: [...c.pos] as Vec3, stamina: c.stamina, weariness: c.weariness, chips: c.chips, hod: c.hod, oilcloth: c.oilcloth,
  };
  return JSON.stringify({ ...w, wetness: w.wetness.map((v) => Math.round(v * WET_SCALE)) });
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function validPiece(p: unknown, t: Terrain): p is Piece {
  if (!isObj(p) || typeof p.kind !== 'string' || !(PIECE_KINDS as readonly string[]).includes(p.kind)) return false;
  if (!Array.isArray(p.a) || (p.b !== undefined && !Array.isArray(p.b))) return false;
  const q = placeQuery(t, 0);
  const kind = p.kind as PieceKind;
  const a = p.a as Vec3;
  const b = p.b as Vec3 | undefined;
  if (!validatePlacement(kind, a, b, typeof p.rot === 'number' ? p.rot : 0, q).ok) return false;
  if (DECK_KINDS.includes(kind)) {
    if (Math.abs(a[1] - q.heightAt(a[0], a[2])) > FLOAT_TOL) return false;
    if (b && Math.abs(b[1] - q.heightAt(b[0], b[2])) > FLOAT_TOL) return false;
  }
  return true;
}

export function loadWorld(text: string | null, t: Terrain): WorldState | null {
  if (text === null) return null;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!isObj(raw) || raw.v !== 1) return null;
  const seed = typeof raw.seed === 'number' ? raw.seed : 0;
  const fresh = newWorld(seed);
  const out: Record<string, unknown> = { ...fresh };
  for (const key of Object.keys(raw)) if (raw[key] !== undefined) out[key] = raw[key];
  // nested objects: fill their missing fields from the fresh world
  for (const key of ['carrier', 'jobs', 'trust', 'pathRepair', 'stats'] as const) {
    const part = raw[key];
    if (isObj(part)) out[key] = { ...(fresh[key] as object), ...part };
  }
  const wet = raw.wetness;
  out.wetness = Array.isArray(wet) && wet.length === WET_W * WET_D
    ? wet.map((v) => (typeof v === 'number' ? v / WET_SCALE : 0))
    : emptyWetness();
  const pieces: unknown[] = Array.isArray(raw.pieces) ? raw.pieces : [];
  out.pieces = pieces.filter((p): p is Piece => validPiece(p, t));
  if (!Array.isArray(raw.loose)) out.loose = [];
  return out as unknown as WorldState;
}

function clockOf(w: WorldState): number { return w.day * DAY_LEN + w.clock; }

/** Pure and idempotent: the later world is the base (local on a tie); pieces union by id; see R18. */
export function mergeWorlds(local: WorldState, remote: WorldState): WorldState {
  const base = clockOf(remote) > clockOf(local) ? remote : local;
  const other = base === local ? remote : local;

  // pieces: union by id; the base copy wins, tips take the max of both
  const byId = new Map<string, Piece>();
  for (const p of base.pieces) byId.set(p.id, { ...p });
  for (const p of other.pieces) {
    const mine = byId.get(p.id);
    if (mine) mine.tips = Math.max(mine.tips, p.tips);
    else byId.set(p.id, { ...p });
  }

  // jobs done: per job the better grade
  const done: Partial<Record<JobId, Grade>> = { ...base.jobs.done };
  for (const [job, grade] of Object.entries(other.jobs.done) as [JobId, Grade][]) {
    const have = done[job];
    if (!have || GRADE_RANK[grade] > GRADE_RANK[have]) done[job] = grade;
  }

  // trust: max per settlement
  const trust = { ...base.trust };
  for (const s of SETTLEMENTS) trust[s] = Math.max(base.trust[s] ?? 0, other.trust[s] ?? 0);

  return { ...base, pieces: [...byId.values()], jobs: { ...base.jobs, done }, trust };
}
