// Gnome neighbours on their routes (R17). Pure: no three.js, no DOM, no Math.random (rules/rng.ts).
import type { GnomeId, NpcState, Piece, Sim, Terrain, Vec2, WorldState } from '../types';
import type { Bus } from '../events';
import { NPC_HOME, PLACES, SETTLEMENTS } from '../world/locations';
import { isBroken, pieceDeckAt, tipPiece, wearOnUse } from './pieces';
import { rand } from './rng';

const WALK_SPEED = 0.9;            // m/s
const ARRIVE_D = 0.2;              // m: a route point counts as reached inside this
const LOOK_EVERY = 30;             // s: how often Pip looks for a piece to cross
const PIP_RANGE = 25;              // m from Spillford
const CROSS_D = 1.0;               // m from the piece midpoint counts as crossing it
const NETTLE_UNTIL = 300;          // clock: Nettle is only out in the morning
const FENCE_X = -131;              // Bare Patch fence, x
const FENCE_HEAR = 15;             // m: the carrier this close hears Yarrow
const WALKABLE = new Set(['plank', 'plankBridge', 'ropeBridge', 'path', 'stones']);

const PIP_PATROL: Vec2[] = [PLACES.pip, [36, 0], [31, -4], [26, 4]];

interface Extra {
  mission: boolean; pieceId: string | null; mid: Vec2; crossed: boolean; look: number;
}
// Private per-gnome state (only Pip uses the mission fields). Not saved: rebuilt by initNpcs.
const extras = new WeakMap<NpcState, Extra>();

function extraOf(n: NpcState): Extra {
  let e = extras.get(n);
  if (!e) { e = { mission: false, pieceId: null, mid: [0, 0], crossed: false, look: 0 }; extras.set(n, e); }
  return e;
}

function comfreyMoved(world: WorldState): boolean {
  return world.jobs.done.d3 !== undefined;
}

export function initNpcs(world: WorldState): NpcState[] {
  const ids = (Object.keys(NPC_HOME) as GnomeId[]).filter((id) => id !== 'yarrow');
  return ids.map((id) => {
    let at: Vec2 = PLACES[NPC_HOME[id]];
    let route: Vec2[] = [at];
    if (id === 'comfrey' && comfreyMoved(world)) { at = PLACES.comfreyTop; route = [at]; }
    if (id === 'pip') route = PIP_PATROL.slice();
    return {
      id, pos: [at[0], 0, at[1]], facing: 0, speed: 0, route, leg: 0, waitS: 0,
      visible: id !== 'nettle' || world.clock < NETTLE_UNTIL,
    };
  });
}

/** Walk toward the current route point; wait 2-4 s at each. Returns after moving or waiting. */
function walk(sim: Sim, n: NpcState, dt: number, bus: Bus, t: Terrain): void {
  const e = extraOf(n);
  const target = n.route[n.leg % n.route.length];
  const dx = target[0] - n.pos[0];
  const dz = target[1] - n.pos[2];
  const d = Math.hypot(dx, dz);
  if (d < ARRIVE_D) {
    if (n.waitS <= 0) {
      if (e.mission && n.leg === n.route.length - 1) {
        // Mission over: back to the patrol loop.
        e.mission = false;
        n.route = PIP_PATROL.slice();
        n.leg = 0;
      } else {
        n.waitS = 2 + 2 * rand(sim);
      }
    } else {
      n.waitS -= dt;
      if (n.waitS <= 0) { n.waitS = 0; n.leg = (n.leg + 1) % n.route.length; }
    }
    n.speed = 0;
  } else {
    const step = Math.min(d, WALK_SPEED * dt);
    n.pos[0] += (dx / d) * step;
    n.pos[2] += (dz / d) * step;
    n.facing = Math.atan2(dx, dz);
    n.speed = WALK_SPEED;
    if (e.mission && !e.crossed && e.pieceId !== null) {
      if (Math.hypot(n.pos[0] - e.mid[0], n.pos[2] - e.mid[1]) < CROSS_D) crossPiece(sim, e, bus);
    }
  }
  const deck = pieceDeckAt(sim.world.pieces, n.pos[0], n.pos[2], sim.env.creekLevel);
  n.pos[1] = deck ? deck.y : t.heightAt(n.pos[0], n.pos[2]);
}

function crossPiece(sim: Sim, e: Extra, bus: Bus): void {
  e.crossed = true;
  const p = sim.world.pieces.find((q) => q.id === e.pieceId);
  if (!p) return;
  wearOnUse(p, 0);
  bus.emit('pieceUsed', { pieceId: p.id, by: 'npc' });
  if (tipPiece(sim.world, p.id, 'npc')) bus.emit('tipped', { pieceId: p.id, by: 'npc' });
}

/** Pip's mission: the nearest walkable piece near Spillford not yet tipped today. */
function pickPiece(world: WorldState): Piece | null {
  const c = SETTLEMENTS.spillford.at;
  let best: Piece | null = null;
  let bestD = Infinity;
  for (const p of world.pieces) {
    if (!WALKABLE.has(p.kind) || p.origin !== 'mine' || isBroken(p)) continue;
    if (p.npcTippedDay === world.day) continue;
    const d = Math.hypot(p.a[0] - c[0], p.a[2] - c[1]);
    if (d > PIP_RANGE) continue;
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

function startMission(world: WorldState, n: NpcState, e: Extra): void {
  const p = pickPiece(world);
  if (!p) return;
  const a: Vec2 = [p.a[0], p.a[2]];
  const b: Vec2 = p.b ? [p.b[0], p.b[2]] : a;
  e.mission = true;
  e.pieceId = p.id;
  e.crossed = false;
  e.mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  n.route = [PLACES.pip, a, b, PLACES.pip];
  n.leg = 0;
  n.waitS = 0;
}

export function stepNpcs(sim: Sim, t: Terrain, dt: number, bus: Bus): void {
  const world = sim.world;
  const comfreyDone = comfreyMoved(world);
  for (const n of sim.npcs) {
    n.visible = n.id !== 'nettle' || world.clock < NETTLE_UNTIL;
    if (n.id === 'comfrey' && comfreyDone && n.route[0][0] !== PLACES.comfreyTop[0]) {
      // Comfrey has moved up to the top after d3.
      n.route = [PLACES.comfreyTop];
      n.leg = 0;
      n.waitS = 0;
      n.pos[0] = PLACES.comfreyTop[0];
      n.pos[2] = PLACES.comfreyTop[1];
    }
    if (n.id === 'pip') {
      const e = extraOf(n);
      e.look -= dt;
      if (e.look <= 0 && !e.mission) {
        e.look = LOOK_EVERY;
        startMission(world, n, e);
      }
    }
    walk(sim, n, dt, bus, t);
  }

  // Yarrow's one line, heard over the fence on day 1.
  if (world.day === 1 && !world.story.yarrowHeard && sim.carrier.pos[0] < FENCE_X + FENCE_HEAR) {
    world.story.yarrowHeard = 1;
    bus.emit('say', { who: 'yarrow', key: 'yarrow.fence' });
  }
}
