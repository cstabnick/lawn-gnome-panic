// Ladders, rope climbs, zip lines and hauling (R13). Pure: no three.js, no DOM.
import type { CarrierState, InputState, Piece, Sim, Terrain, Vec3 } from '../types';
import { CLIMB_R, CLIMB_SPEED, HAUL_T, LADDER_MAX_R, ZIP_ACCEL, ZIP_SPEED0, ZIP_SPEED_R } from '../config';
import type { Bus } from '../events';
import { hodMass, loadRatio } from './load';
import { looseNear } from './fall';
import { isBroken, wearOnUse } from './pieces';

// Local constants (not in config.ts yet).
const ZIP_HANG = 1.4;     // the carrier hangs this far above a zip anchor
const STEP_OFF = 0.6;     // metres stepped off the end of a climb
const LAND_PAST = 1.0;    // a zip lands this far past its far anchor
const HAUL_R = 2.0;       // a loose item this close to the foot can be hauled up
const HAUL_SIDE = 0.6;    // the hauled item lands this far to the gnome's right

function distXZ(p: Vec3, x: number, z: number): number { return Math.hypot(p[0] - x, p[2] - z); }
function dist3(a: Vec3, b: Vec3): number { return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function findPiece(sim: Sim, id: string): Piece | undefined { return sim.world.pieces.find((p) => p.id === id); }
function faceToward(c: CarrierState, x: number, z: number): void {
  const dx = x - c.pos[0], dz = z - c.pos[2];
  if (Math.hypot(dx, dz) > 1e-6) c.facing = Math.atan2(dx, dz);
}

export function canClimb(sim: Sim, p: Piece): string | null {
  if (isBroken(p)) return 'Broken';
  const c = sim.carrier;
  const r = loadRatio(c.hod, c.oilcloth);
  if (p.kind === 'ladder' && r > LADDER_MAX_R) {
    return `Too heavy for the ladder: ${r.toFixed(1)} / ${LADDER_MAX_R.toFixed(1)}`;
  }
  if ((p.kind === 'ladder' || p.kind === 'rope' || p.kind === 'zip') && c.hod.hands !== null) {
    return 'Hands must be free';
  }
  return null;
}

export function startClimb(sim: Sim, p: Piece): boolean {
  if (p.kind !== 'ladder' && p.kind !== 'rope') return false;
  const b = p.b;
  if (!b) return false;
  const c = sim.carrier;
  if (c.mode !== 'walk' || canClimb(sim, p) !== null) return false;
  const a = p.a;
  const da = distXZ(a, c.pos[0], c.pos[2]);
  const db = distXZ(b, c.pos[0], c.pos[2]);
  if (Math.min(da, db) > CLIMB_R) return false;
  // Nearer the top anchor climbs down; nearer the foot climbs up.
  const down = da < db;
  const from: Vec3 = down ? a : b;
  const to: Vec3 = down ? b : a;
  const kind: 1 | 2 | 3 = p.kind === 'ladder' ? 1 : down ? 3 : 2;
  const len = Math.max(0.01, dist3(a, b));
  c.climb = { pieceId: p.id, kind, t: 0, from, to, speed: CLIMB_SPEED / len };
  c.mode = 'climb';
  c.modeT = 0;
  faceToward(c, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
  return true;
}

export function startZip(sim: Sim, p: Piece): boolean {
  if (p.kind !== 'zip') return false;
  const b = p.b;
  if (!b) return false;
  const c = sim.carrier;
  if (c.mode !== 'walk' || canClimb(sim, p) !== null) return false;
  const a = p.a;
  if (distXZ(a, c.pos[0], c.pos[2]) > CLIMB_R) return false;
  c.climb = {
    pieceId: p.id, kind: 4, t: 0,
    from: [a[0], a[1] + ZIP_HANG, a[2]], to: [b[0], b[1] + ZIP_HANG, b[2]], speed: 0,
  };
  c.mode = 'zip';
  c.modeT = 0;
  faceToward(c, b[0], b[2]);
  return true;
}

export function startHaul(sim: Sim, p: Piece): boolean {
  if (p.kind !== 'rope') return false;
  const b = p.b;
  if (!b) return false;
  const c = sim.carrier;
  if (c.mode !== 'walk') return false;
  const a = p.a;
  if (distXZ(a, c.pos[0], c.pos[2]) > CLIMB_R) return false;
  if (!looseNear(sim, b[0], b[2], HAUL_R)) return false;
  c.climb = { pieceId: p.id, kind: 2, t: 0, from: [b[0], b[1], b[2]], to: [a[0], a[1], a[2]], speed: 1 / HAUL_T };
  c.mode = 'haul';
  c.modeT = 0;
  return true;
}

function stepRope(sim: Sim, input: InputState, dt: number, bus: Bus): void {
  const c = sim.carrier;
  const info = c.climb!;
  if (Math.hypot(input.move[0], input.move[1]) > 0.3) info.t = Math.min(1, info.t + info.speed * dt);
  c.pos = lerp3(info.from, info.to, info.t);
  c.vel = [0, 0, 0];
  if (info.t < 1) return;
  // Step off the far end, away from the line.
  const { from, to } = info;
  let dx = to[0] - from[0], dz = to[2] - from[2];
  const h = Math.hypot(dx, dz);
  if (h > 1e-6) { dx /= h; dz /= h; } else { dx = Math.sin(c.facing); dz = Math.cos(c.facing); }
  c.pos = [to[0] + dx * STEP_OFF, to[1], to[2] + dz * STEP_OFF];
  c.mode = 'walk';
  c.climb = null;
  c.modeT = 0;
  const piece = findPiece(sim, info.pieceId);
  if (piece) wearOnUse(piece, loadRatio(c.hod, c.oilcloth));
  bus.emit('pieceUsed', { pieceId: info.pieceId, by: 'me' });
}

function stepZip(sim: Sim, t: Terrain, input: InputState, dt: number, bus: Bus): void {
  const c = sim.carrier;
  const info = c.climb!;
  const r = loadRatio(c.hod, c.oilcloth);
  const { from, to } = info;
  const len = Math.max(0.01, dist3(from, to));
  const dir: Vec3 = [(to[0] - from[0]) / len, (to[1] - from[1]) / len, (to[2] - from[2]) / len];
  const hd = Math.hypot(dir[0], dir[2]) || 1;
  const hx = dir[0] / hd, hz = dir[2] / hd;
  if (input.move[0] * hx + input.move[1] * hz < -0.3) {
    // Holding back brakes, but never below 1 m/s.
    info.speed = Math.max(Math.min(info.speed, 1), info.speed - 2 * ZIP_ACCEL * dt);
  } else {
    info.speed = Math.min(zipSpeed(r), info.speed + ZIP_ACCEL * dt);
  }
  info.t = Math.min(1, info.t + (info.speed / len) * dt);
  c.pos = lerp3(from, to, info.t);
  c.vel = [dir[0] * info.speed, dir[1] * info.speed, dir[2] * info.speed];
  if (info.t < 1) return;
  const lx = to[0] + hx * LAND_PAST, lz = to[2] + hz * LAND_PAST;
  c.pos = [lx, t.heightAt(lx, lz), lz];
  c.vel = [0, 0, 0];
  c.mode = 'walk';
  c.climb = null;
  c.modeT = 0;
  const piece = findPiece(sim, info.pieceId);
  if (piece) wearOnUse(piece, r);
  bus.emit('zipArrived', { mass: hodMass(c.hod, c.oilcloth) });
  bus.emit('pieceUsed', { pieceId: info.pieceId, by: 'me' });
}

function stepHaul(sim: Sim, dt: number, bus: Bus): void {
  const c = sim.carrier;
  const info = c.climb!;
  c.modeT += dt;
  info.t = Math.min(1, c.modeT / HAUL_T);
  if (c.modeT < HAUL_T) return;
  const item = looseNear(sim, info.from[0], info.from[2], HAUL_R);
  if (item) {
    // Right of the gnome = (-cos f, 0, sin f).
    const rx = -Math.cos(c.facing), rz = Math.sin(c.facing);
    item.pos = [c.pos[0] + rx * HAUL_SIDE, c.pos[1], c.pos[2] + rz * HAUL_SIDE];
    item.vel = [0, 0];
  }
  c.mode = 'walk';
  c.climb = null;
  c.modeT = 0;
  const piece = findPiece(sim, info.pieceId);
  if (piece) wearOnUse(piece, loadRatio(c.hod, c.oilcloth));
  bus.emit('pieceUsed', { pieceId: info.pieceId, by: 'me' });
}

export function stepClimb(sim: Sim, t: Terrain, input: InputState, dt: number, bus: Bus): void {
  const c = sim.carrier;
  if (c.mode !== 'climb' && c.mode !== 'zip' && c.mode !== 'haul') return;
  if (!c.climb) { c.mode = 'walk'; return; }
  if (c.mode === 'climb') stepRope(sim, input, dt, bus);
  else if (c.mode === 'zip') stepZip(sim, t, input, dt, bus);
  else stepHaul(sim, dt, bus);
}

export function zipSpeed(r: number): number { return ZIP_SPEED0 + ZIP_SPEED_R * r; }
