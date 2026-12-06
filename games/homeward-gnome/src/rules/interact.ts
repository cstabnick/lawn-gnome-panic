// Prompts and the interact and set-down actions (README "Controls", mechanics §6-§7). Pure: effects go through the bus.
import type { GnomeId, ItemKind, JobId, Piece, Prompt, Sim, SettlementId, Terrain, Vec2 } from '../types';
import type { Bus } from '../events';
import { CLIMB_R, INTERACT_R, ITEMS, JOBS, PICKUP_R, PIECES } from '../config';
import { PLACES, SETTLEMENTS } from '../world/locations';
import { allStacks, takeItem } from './load';
import { dropLoose, looseNear, pickUpLoose } from './fall';
import { canDeliverHere, deliver, jobAtGiver, takeJob } from './jobs';
import { canClimb, startClimb, startHaul, startZip } from './climb';
import { isBroken, nearestPiece, repairPiece, salvagePiece, tipPiece, wearStage } from './pieces';
import { claimRation, stallKinds } from './economy';
import { restAndNewDay } from './story';

const REST_R = 2;           // rest at the Pothouse bench or a shelter
const SET_DOWN_AHEAD = 0.6; // metres in front where a set-down item lands

const dist = (x: number, z: number, p: Vec2): number => Math.hypot(x - p[0], z - p[1]);
const at2 = (p: [number, number, number]): Vec2 => [p[0], p[2]];

function pieceById(sim: Sim, id: string): Piece | null {
  return sim.world.pieces.find((p) => p.id === id) ?? null;
}

/** Whether the hod holds the piece's cheapest material (the one a repair uses). */
function hasRepairMaterial(sim: Sim, p: Piece): boolean {
  const kinds = Object.keys(PIECES[p.kind].cost) as ItemKind[];
  if (kinds.length === 0) return false;
  const cheapest = kinds.reduce((a, b) => (ITEMS[b].mass < ITEMS[a].mass ? b : a));
  return allStacks(sim.carrier.hod).some((s) => s.kind === cheapest);
}

function talkKey(sim: Sim, npc: GnomeId): string {
  if (npc === 'cress') {
    const level = sim.env.creekLevel;
    return level < 0.05 ? 'cress.dry' : level < 0.12 ? 'cress.rising' : 'cress.high';
  }
  if (npc === 'nettle') return 'nettle.morning';
  return `${npc}.talk`;
}

export function promptFor(sim: Sim, _t: Terrain): Prompt | null {
  const w = sim.world;
  const c = sim.carrier.pos;
  const x = c[0];
  const z = c[2];

  const delivering = canDeliverHere(sim, x, z);
  if (delivering) return { action: 'deliver', label: 'Deliver', target: delivering };

  const giving = jobAtGiver(w, x, z);
  if (giving) return { action: 'takeJob', label: 'Take job', target: giving };

  const loose = looseNear(sim, x, z, PICKUP_R);
  if (loose) return { action: 'pickUp', label: 'Pick up', target: loose.id };

  for (const p of w.pieces) {
    if (p.kind === 'zip' && dist(x, z, at2(p.a)) <= CLIMB_R + 0.5) {
      return { action: 'zip', label: 'Ride', target: p.id };
    }
  }

  for (const p of w.pieces) {
    if (p.kind !== 'rope' || !p.b || dist(x, z, at2(p.a)) > CLIMB_R) continue;
    if (looseNear(sim, p.b[0], p.b[2], CLIMB_R)) return { action: 'haul', label: 'Haul', target: p.id };
  }

  for (const p of w.pieces) {
    if (p.kind !== 'ladder' && p.kind !== 'rope') continue;
    if (canClimb(sim, p) !== null) continue;
    const foot = p.b ?? p.a;
    if (dist(x, z, at2(foot)) <= CLIMB_R) return { action: 'climb', label: 'Climb', target: p.id };
    if (p.kind === 'rope' && dist(x, z, at2(p.a)) <= CLIMB_R) {
      return { action: 'climb', label: 'Climb down', target: p.id };
    }
  }

  if (dist(x, z, PLACES.pothouseRest) <= REST_R) return { action: 'rest', label: 'Rest', target: null };
  for (const p of w.pieces) {
    if (p.kind === 'shelter' && !isBroken(p) && dist(x, z, at2(p.a)) <= REST_R) {
      return { action: 'rest', label: 'Rest', target: null };
    }
  }

  const tipping = nearestPiece(w.pieces, x, z, INTERACT_R, (p) => p.origin === 'shared' && p.tippedDay !== w.day);
  if (tipping) return { action: 'tip', label: 'Tip hat', target: tipping.id };

  const repairing = nearestPiece(w.pieces, x, z, INTERACT_R, (p) => wearStage(p) >= 1 && hasRepairMaterial(sim, p));
  if (repairing) return { action: 'repair', label: 'Repair', target: repairing.id };
  const salvaging = nearestPiece(w.pieces, x, z, INTERACT_R, isBroken);
  if (salvaging) return { action: 'salvage', label: 'Salvage', target: salvaging.id };

  if (dist(x, z, PLACES.ration) <= INTERACT_R + 1 && w.rationDay !== w.day) {
    return { action: 'ration', label: 'Take ration', target: null };
  }

  for (const id of Object.keys(SETTLEMENTS) as SettlementId[]) {
    if (dist(x, z, PLACES[SETTLEMENTS[id].stall]) <= INTERACT_R + 1 && stallKinds(w, id).length > 0) {
      return { action: 'stall', label: 'Buy', target: id };
    }
  }

  for (const npc of sim.npcs) {
    if (npc.visible && dist(x, z, [npc.pos[0], npc.pos[2]]) <= INTERACT_R) {
      return { action: 'talk', label: 'Talk', target: npc.id };
    }
  }

  return null;
}

export function doInteract(sim: Sim, t: Terrain, bus: Bus): void {
  const p = promptFor(sim, t);
  if (!p) return;
  const w = sim.world;
  const id = p.target;

  switch (p.action) {
    case 'deliver': {
      const job = id as JobId;
      const r = deliver(sim, job);
      if (!r) return;
      bus.emit('delivered', r);
      const receiver = JOBS[job].receiver;
      bus.emit('say', { who: receiver, key: `${job}.${r.grade}` });
      if (job === 'd2' && r.delivered < r.expected) bus.emit('say', { who: receiver, key: 'd2.short' });
      return;
    }
    case 'takeJob': {
      const job = id as JobId;
      if (takeJob(sim, t, job) !== null) return;
      bus.emit('openPanel', { panel: 'jobs', at: JOBS[job].from });
      const giver = JOBS[job].giver;
      if (giver) bus.emit('say', { who: giver, key: `${job}.offer` });
      return;
    }
    case 'pickUp': {
      const item = w.loose.find((l) => l.id === id);
      if (!item) return;
      const count = item.stack.count;
      if (pickUpLoose(sim, item.id)) bus.emit('pickedUp', { stack: count });
      return;
    }
    case 'zip':
    case 'climb':
    case 'haul': {
      const piece = id ? pieceById(sim, id) : null;
      if (!piece) return;
      if (p.action === 'zip') startZip(sim, piece);
      else if (p.action === 'climb') startClimb(sim, piece);
      else startHaul(sim, piece);
      return;
    }
    case 'rest':
      restAndNewDay(sim, t, bus);
      return;
    case 'tip':
      if (id && tipPiece(w, id, 'me')) bus.emit('tipped', { pieceId: id, by: 'me' });
      return;
    case 'repair':
      if (id) repairPiece(sim, id);
      return;
    case 'salvage':
      if (id) salvagePiece(sim, t, id);
      return;
    case 'ration':
      if (claimRation(sim, t)) bus.emit('say', { who: 'burnet', key: 'burnet.ration' });
      return;
    case 'stall':
      bus.emit('openPanel', { panel: 'stall', at: id as SettlementId });
      return;
    case 'talk': {
      const npc = id as GnomeId;
      bus.emit('say', { who: npc, key: talkKey(sim, npc) });
      return;
    }
  }
}

export function doSetDown(sim: Sim, t: Terrain, _bus: Bus): void {
  const c = sim.carrier;
  if (c.hod.hands) {
    const s = takeItem(c.hod, 'hands');
    if (s) {
      const x = c.pos[0] + Math.sin(c.facing) * SET_DOWN_AHEAD;
      const z = c.pos[2] + Math.cos(c.facing) * SET_DOWN_AHEAD;
      dropLoose(sim, s, x, z, t.heightAt(x, z));
    }
    return;
  }
  if (c.hodOn) {
    c.hodOn = false;
    c.mode = 'sit';
  } else {
    c.hodOn = true;
    c.mode = 'walk';
  }
}
