// Watches living things each frame: the player's and nearby gnomes' footsteps by surface, splashes, critter calls,
// world event stingers.
import type { Critter, CritterKind, CritterMode } from '../npc/critters';
import { surfaceAt, type SurfaceKind } from '../terrain/surfaces';
import { swimState, type SwimState } from '../vehicle/swim';
import { COAST, type Rect } from '../coast/config';
import { INTERIOR_MIN_X } from '../interiors/space';
import { interiorAt } from '../interiors/registry';
import { onSidewalk } from '../vehicle/parking';
import { footpathStrips, pavementStrips, type Row } from '../pardonlin/groundPlan';
import { heightAt } from '../terrain/terrain';
import type { Npc, World } from '../types';
import { play2d, playAt } from './bus';
import type { CritterSoundId, StepSoundId } from './ids';

export interface LifeSoundFrame {
  dt: number;
  /** Seconds since start. */
  time: number;
  player: { x: number; y: number; z: number; onFoot: boolean; grounded: boolean; airborne: boolean };
  world: World;
  critters: readonly Critter[];
  npcs: readonly Npc[];
  /** 0 day .. 1 night. */
  night: number;
  /** worldEvents.activeEvent()?.kind ?? null. */
  eventKind: string | null;
}

export interface LifeSounds {
  update(f: LifeSoundFrame): void;
}

const STRIDE = 0.85;
const TELEPORT = 5;
const FAST = 6;
const NPC_PERIOD = 0.15;
const NPC_RANGE2 = 14 * 14;
const NPC_WALK = 0.42;
const NPC_FLEE = 0.26;
const NPC_FORGET = 5;
const CRIT_PERIOD = 0.25;
const CRIT_RANGE2 = 45 * 45;
const BEE_RANGE2 = 15 * 15;
const NIGHT = 0.6;

const CRITTER_CALL: Record<CritterKind, CritterSoundId> = {
  cow: 'moo',
  sheep: 'baa',
  pig: 'oink',
  hen: 'cluck',
  squirrel: 'squirrel',
  'polar-bear': 'bear',
  bee: 'bee-buzz',
  // E31 small wildlife (stand-ins from the existing set where there is no own call).
  hare: 'squirrel',
  hedgehog: 'squirrel',
  fox: 'crow',
  frog: 'frog',
  duck: 'bird-chirp',
  crab: 'critter-thud',
  butterfly: 'cricket',
  dragonfly: 'cricket',
  deer: 'deer-bark',
  stag: 'deer-bark',
  fawn: 'deer-bark',
  goat: 'goat-bleat',
};

/** The call a critter makes (alarmed or calm). */
export function critterCall(kind: CritterKind): CritterSoundId {
  return CRITTER_CALL[kind];
}

/** The footstep sound for a surface. */
export function stepId(kind: SurfaceKind): StepSoundId {
  return `step-${kind}` as StepSoundId;
}

const BUILT_RECTS: readonly Rect[] = [COAST.boardwalk.rect, COAST.pier.handle, COAST.pier.bowl, COAST.pier.spur];
const ROOF_RISE = 1.5;

function inRect(x: number, z: number, r: Rect): boolean {
  return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
}

/** Interior floor -> footstep surface. */
const FLOOR_STEP: Record<'wood' | 'stone' | 'earth' | 'concrete', 'wood' | 'stone' | 'dirt' | 'asphalt'> = {
  wood: 'wood',
  stone: 'stone',
  earth: 'dirt',
  concrete: 'asphalt',
};

// Pardonlin's hard paving as a point test: strip rows bucketed into square cells (a row's reach is PAVE_OUTER, under a
// cell width), built once on first use. Gravel is left out so the terrain decides.
const PAVING_CELL = 16;
interface PavingEntry { x: number; z: number; nx: number; nz: number; from: number; to: number }
let pavingCells: Map<number, PavingEntry[]> | null = null;

function cellKey(cx: number, cz: number): number {
  return cx * 100003 + cz;
}

function buildPavingCells(): Map<number, PavingEntry[]> {
  const cells = new Map<number, PavingEntry[]>();
  const strips = [...pavementStrips(), ...footpathStrips()].filter((s) => s.kind !== 'gravel');
  for (const s of strips) {
    for (const row of s.rows as Row[]) {
      const key = cellKey(Math.floor(row.x / PAVING_CELL), Math.floor(row.z / PAVING_CELL));
      let list = cells.get(key);
      if (!list) cells.set(key, (list = []));
      list.push({ x: row.x, z: row.z, nx: row.nx, nz: row.nz, from: s.from, to: s.to });
    }
  }
  return cells;
}

/** True when (x, z) lies on a laid Pardonlin pavement, kerb, cobbled or flagged footpath. */
function onPardonlinPaving(x: number, z: number): boolean {
  pavingCells ??= buildPavingCells();
  const cx = Math.floor(x / PAVING_CELL);
  const cz = Math.floor(z / PAVING_CELL);
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const list = pavingCells.get(cellKey(cx + i, cz + j));
      if (!list) continue;
      for (const e of list) {
        // Offset along the mitred normal, then the distance off that line (rows are 1.5 to 2 m apart).
        const dx = x - e.x;
        const dz = z - e.z;
        const nn = e.nx * e.nx + e.nz * e.nz;
        if (nn === 0) continue;
        const u = (dx * e.nx + dz * e.nz) / nn;
        if (u < e.from || u > e.to) continue;
        const rx = dx - u * e.nx;
        const rz = dz - u * e.nz;
        if (rx * rx + rz * rz <= 1.5 * 1.5) return true;
      }
    }
  }
  return false;
}

/**
 * What the feet stand on when it is built rather than ground: the interior's floor (wood, stone, dirt or asphalt for
 * earth or concrete), 'wood' on the boardwalk and pier, 'stone' on a roof or deck more than 1.5 m above the terrain and on
 * a city sidewalk or Pardonlin's paving; null to fall back to the terrain surface. `terrainY` is the ground height at x, z.
 */
export function stepSurface(x: number, y: number, z: number, terrainY: number): 'wood' | 'stone' | 'dirt' | 'asphalt' | null {
  if (x >= INTERIOR_MIN_X) return FLOOR_STEP[interiorAt(x, z)?.def.floor ?? 'wood'];
  for (const r of BUILT_RECTS) if (inRect(x, z, r)) return y > terrainY - 0.5 ? 'wood' : null;
  if (y - terrainY > ROOF_RISE) return 'stone';
  if (onSidewalk(x, z) || onPardonlinPaving(x, z)) return 'stone';
  return null;
}

/** How many steps land when moving `moved` metres with `carry` metres left over from before, and what is left over. */
export function strideSteps(carry: number, moved: number, stride: number): { steps: number; carry: number } {
  const total = carry + moved;
  if (!(stride > 0) || total < stride) return { steps: 0, carry: total };
  const steps = Math.floor(total / stride);
  return { steps, carry: total - steps * stride };
}

/** Seconds between calm calls, [min, max]. */
function callRange(kind: CritterKind): [number, number] {
  if (kind === 'bee') return [2, 4];
  if (kind === 'polar-bear') return [15, 30];
  return [6, 16];
}

function randIn([lo, hi]: [number, number]): number {
  return lo + Math.random() * (hi - lo);
}

interface CritterEntry { mode: CritterMode; next: number; stamp: number }
interface GnomeEntry { next: number; seen: number }

export function createLifeSounds(): LifeSounds {
  // Player
  let hasPrev = false;
  let px = 0;
  let py = 0;
  let pz = 0;
  let carry = 0;
  let prevSwim: SwimState = 'dry';
  // Gnomes
  let npcAcc = 0;
  const gnomes = new Map<number, GnomeEntry>();
  // Critters
  let critAcc = 0;
  let stamp = 0;
  const critters = new Map<number, CritterEntry>();
  // Events
  let prevEvent: string | null = null;

  function playerFeet(f: LifeSoundFrame, moved: number, dt: number): void {
    const p = f.player;
    const moving = p.onFoot && p.grounded && !p.airborne;
    if (!moving || !hasPrev || moved > TELEPORT || dt <= 0) {
      carry = 0;
      return;
    }
    const speed = moved / dt;
    const water = swimState(p.x, p.y, p.z) === 'wade';
    const built = water ? null : stepSurface(p.x, p.y, p.z, heightAt(p.x, p.z));
    const id: StepSoundId = built ? `step-${built}` : stepId(water ? 'water' : surfaceAt(p.x, p.z, f.world).kind);
    const r = strideSteps(carry, moved, STRIDE);
    carry = r.carry;
    const param = speed > FAST ? 1 : 0.5;
    for (let i = 0; i < Math.min(r.steps, 2); i++) playAt(id, { x: p.x, z: p.z }, { param });
  }

  function playerSplashes(f: LifeSoundFrame, moved: number, dt: number): void {
    const p = f.player;
    const sw = swimState(p.x, p.y, p.z);
    if (!p.onFoot) {
      prevSwim = sw;
      return;
    }
    if (sw !== prevSwim && hasPrev) {
      const speed = dt > 0 ? moved / dt : 0;
      const fall = dt > 0 ? Math.abs(p.y - py) / dt : 0;
      if (prevSwim === 'dry' && (sw === 'wade' || sw === 'bob')) {
        const big = sw === 'bob' && (speed > FAST || fall > FAST);
        playAt(big ? 'splash-big' : 'splash-small', { x: p.x, z: p.z });
      } else if (prevSwim === 'bob' && sw === 'dry') {
        playAt('step-water', { x: p.x, z: p.z }, { param: 1 });
      }
    }
    prevSwim = sw;
  }

  function gnomeStep(n: Npc, step: number, f: LifeSoundFrame): void {
    let e = gnomes.get(n.id);
    if (!e) {
      e = { next: Math.random() * NPC_WALK, seen: f.time };
      gnomes.set(n.id, e);
    }
    e.seen = f.time;
    e.next -= step;
    if (e.next > 0) return;
    e.next = n.state === 'flee' ? NPC_FLEE : NPC_WALK;
    playAt(stepId(surfaceAt(n.x, n.z, f.world).kind), { x: n.x, z: n.z }, { gain: 0.4 });
  }

  function gnomeFootsteps(f: LifeSoundFrame, step: number): void {
    let a: Npc | null = null;
    let b: Npc | null = null;
    let da = Infinity;
    let db = Infinity;
    for (const n of f.npcs) {
      if (n.state !== 'walk' && n.state !== 'flee') continue;
      const dx = n.x - f.player.x;
      const dz = n.z - f.player.z;
      const d = dx * dx + dz * dz;
      if (d > NPC_RANGE2) continue;
      if (d < da) {
        b = a;
        db = da;
        a = n;
        da = d;
      } else if (d < db) {
        b = n;
        db = d;
      }
    }
    if (a) gnomeStep(a, step, f);
    if (b) gnomeStep(b, step, f);
    for (const [id, e] of gnomes) if (f.time - e.seen > NPC_FORGET) gnomes.delete(id);
  }

  function critterPass(f: LifeSoundFrame, step: number): void {
    stamp++;
    const quietNight = f.night >= NIGHT;
    for (const c of f.critters) {
      const dx = c.x - f.player.x;
      const dz = c.z - f.player.z;
      const d2 = dx * dx + dz * dz;
      let e = critters.get(c.id);
      if (!e) {
        e = { mode: c.mode, next: randIn(callRange(c.kind)), stamp };
        critters.set(c.id, e);
      }
      e.stamp = stamp;
      const prev = e.mode;
      e.mode = c.mode;
      if (d2 > CRIT_RANGE2) continue;
      const pos = { x: c.x, z: c.z };
      if (prev !== c.mode) {
        if (c.mode === 'flee' || c.mode === 'chase') playAt(critterCall(c.kind), pos, { param: 1 });
        else if (c.mode === 'down') playAt('critter-thud', pos);
      }
      if (c.mode === 'idle' || c.mode === 'wander') {
        if (c.kind === 'bee' && d2 > BEE_RANGE2) continue;
        const quiet = quietNight && (c.kind === 'cow' || c.kind === 'sheep' || c.kind === 'hen');
        e.next -= quiet ? step * 0.5 : step;
        if (e.next <= 0) {
          playAt(critterCall(c.kind), pos);
          e.next = randIn(callRange(c.kind));
        }
      }
    }
    for (const [id, e] of critters) if (e.stamp !== stamp) critters.delete(id);
  }

  function worldEvents(f: LifeSoundFrame): void {
    if (f.eventKind === prevEvent) return;
    if (f.eventKind === null) play2d('event-end');
    else if (prevEvent === null) play2d('event-start');
    if (f.eventKind === 'hoa-raid') play2d('horn-hoa');
    prevEvent = f.eventKind;
  }

  return {
    update(f) {
      const { dt, player: p } = f;
      worldEvents(f);

      const moved = hasPrev ? Math.hypot(p.x - px, p.z - pz) : 0;
      playerFeet(f, moved, dt);
      playerSplashes(f, moved, dt);
      hasPrev = true;
      px = p.x;
      py = p.y;
      pz = p.z;

      npcAcc += dt;
      if (npcAcc >= NPC_PERIOD) {
        const step = npcAcc;
        npcAcc = 0;
        if (f.npcs.length > 0) gnomeFootsteps(f, step);
        else gnomes.clear();
      }

      critAcc += dt;
      if (critAcc >= CRIT_PERIOD) {
        const step = critAcc;
        critAcc = 0;
        if (f.critters.length > 0) critterPass(f, step);
        else critters.clear();
      }
    },
  };
}
