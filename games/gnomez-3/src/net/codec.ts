// E11.1b: pure wire codecs. Signatures are final (see protocol.ts CodecApi).
import type { Vehicle } from '../game/vehicles';
import type { AgentSnap } from '../game/types';
import type { VehicleWire, WorldAgent } from './protocol';

/** Bytes per packed agent record. */
const REC = 24;
/** Chunk size for String.fromCharCode when building the binary string (keeps the argument list small). */
const CHUNK = 8192;
/** Faction 255 on the wire means "none" (-1 in memory). */
const FACTION_NONE = 255;

function clampU8(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(255, Math.round(v)));
}

function clampI16(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-32767, Math.min(32767, Math.round(v)));
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const part = bytes.subarray(i, Math.min(bytes.length, i + CHUNK));
    bin += String.fromCharCode.apply(null, Array.from(part));
  }
  return btoa(bin);
}

function base64ToBytes(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Packs agents into 24-byte little-endian records, base64 encoded. vx/vz are sent in cm/s, clamped to +-327.67 m/s. */
export function packAgents(a: readonly WorldAgent[]): string {
  const buf = new ArrayBuffer(a.length * REC);
  const dv = new DataView(buf);
  for (let i = 0; i < a.length; i++) {
    const g = a[i];
    const o = i * REC;
    dv.setUint32(o, g.uid >>> 0, true);
    dv.setFloat32(o + 4, g.x, true);
    dv.setFloat32(o + 8, g.z, true);
    dv.setInt16(o + 12, clampI16(g.vx * 100), true);
    dv.setInt16(o + 14, clampI16(g.vz * 100), true);
    dv.setUint8(o + 16, clampU8(g.hp));
    dv.setUint8(o + 17, clampU8(g.kind));
    dv.setUint8(o + 18, clampU8(g.sub));
    dv.setUint8(o + 19, clampU8(g.folk));
    dv.setUint8(o + 20, clampU8(g.state));
    dv.setUint8(o + 21, clampU8(g.infection));
    const f = g.faction < 0 || g.faction > 254 ? FACTION_NONE : Math.round(g.faction);
    dv.setUint8(o + 22, f);
    dv.setUint8(o + 23, clampU8(g.ctrl));
  }
  return bytesToBase64(new Uint8Array(buf));
}

/** Decodes at most `n` records from a packed string. Bad base64 returns []. Never reads past the data. */
export function unpackAgents(s: string, n: number): WorldAgent[] {
  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(s);
  } catch {
    return [];
  }
  const count = Math.max(0, Math.min(Math.floor(n) || 0, Math.floor(bytes.length / REC)));
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: WorldAgent[] = [];
  for (let i = 0; i < count; i++) {
    const o = i * REC;
    const f = dv.getUint8(o + 22);
    out.push({
      uid: dv.getUint32(o, true),
      x: dv.getFloat32(o + 4, true),
      z: dv.getFloat32(o + 8, true),
      vx: dv.getInt16(o + 12, true) / 100,
      vz: dv.getInt16(o + 14, true) / 100,
      hp: dv.getUint8(o + 16),
      kind: dv.getUint8(o + 17),
      sub: dv.getUint8(o + 18),
      folk: dv.getUint8(o + 19),
      state: dv.getUint8(o + 20),
      infection: dv.getUint8(o + 21),
      faction: f === FACTION_NONE ? -1 : f,
      ctrl: dv.getUint8(o + 23),
    });
  }
  return out;
}

/** Scene-local snap -> world agent (x = originX * 2 + snap.x). */
export function snapToWorld(s: AgentSnap, originX: number, originY: number): WorldAgent {
  return {
    uid: s.uid, kind: s.kind, sub: s.sub, folk: s.folk,
    x: originX * 2 + s.x, z: originY * 2 + s.y,
    vx: s.vx, vz: s.vy,
    hp: s.hp, state: s.state, infection: s.infection, faction: s.faction, ctrl: s.ctrl,
  };
}

/** World agent -> scene-local snap for a window with this origin. */
export function worldToSnap(a: WorldAgent, originX: number, originY: number): AgentSnap {
  return {
    uid: a.uid, kind: a.kind, sub: a.sub, folk: a.folk,
    x: a.x - originX * 2, y: a.z - originY * 2,
    vx: a.vx, vy: a.vz,
    hp: a.hp, state: a.state, infection: a.infection, faction: a.faction, ctrl: a.ctrl,
  };
}

/** Scene-local vehicle -> wire vehicle in world metres. */
export function vehicleToWire(v: Vehicle, originX: number, originY: number): VehicleWire {
  return {
    id: v.id, kind: v.kind,
    x: originX * 2 + v.x, y: v.y, z: originY * 2 + v.z,
    yaw: v.yaw,
    qx: v.qx, qy: v.qy, qz: v.qz, qw: v.qw,
    speed: v.speed, hp: v.hp, fuel: v.fuel,
    wreck: v.wreck ? 1 : 0,
    driver: v.driver,
    tint: v.tint, wheelSpin: v.wheelSpin, steerVis: v.steerVis,
  };
}

/** Wire vehicle -> scene-local Vehicle for a window with this origin (wheelSpin, steerVis kept; noiseT zeroed). */
export function vehicleFromWire(w: VehicleWire, originX: number, originY: number): Vehicle {
  return {
    id: w.id, kind: w.kind,
    x: w.x - originX * 2, y: w.y, z: w.z - originY * 2,
    yaw: w.yaw,
    qx: w.qx, qy: w.qy, qz: w.qz, qw: w.qw,
    speed: w.speed, hp: w.hp, fuel: w.fuel,
    wreck: w.wreck === 1,
    driver: w.driver,
    tint: w.tint, wheelSpin: w.wheelSpin, steerVis: w.steerVis,
    noiseT: 0,
  };
}
