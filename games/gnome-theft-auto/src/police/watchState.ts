// Hat Watch shared state and types: the closure state of createWatch in one object, the unit/pursuit/roadblock records,
// and the road/line-of-sight helpers. Moved verbatim from police.ts (epic 7).
import type * as THREE from 'three';
import type { PlayerState } from '@lawn/gnome';
import type { PursuitPlan } from '../traffic/pursuitRoute';
import type { Ragdoll } from '../npc/ragdoll';
import type { gnomeState } from '../npc/gnomes';
import type { Box, Fx, Npc, RoadNode, Vehicle } from '../types';
import { nodeY } from '../highways/roads';

/** Officers within this distance of the player count as "seeing" the player for cooling. */
export const SEEN_DISTANCE = 40;

export interface Unit {
  npc: Npc;
  role: 'officer' | 'guard' | 'squad';
  /** Droplet hits taken so far. */
  hits: number;
  /** Guards only: the post they stand at. */
  post: { x: number; z: number } | null;
  /** Surplus officer walking away from the player. */
  leaving: boolean;
  /** Seconds since the last shot. */
  sprayT: number;
  /** Reused PlayerState for model.update. */
  state: PlayerState;
  rag: Ragdoll | null;
  upFromX: number;
  upFromZ: number;
  /** The pistol in the right hand (gunHold.ts placeInHand). */
  held: THREE.Object3D;
  /** True while the aim pose (gunHold.ts poseGunArms) is on the arms. */
  aimed: boolean;
}

export interface Pursuit {
  vehicle: Vehicle;
  kind: 'ride-on' | 'zero-turn' | 'hoa-van';
  ring?: THREE.Mesh;
  lightbar?: { red: THREE.MeshBasicMaterial; blue: THREE.MeshBasicMaterial; group: THREE.Group };
  citationT: number;
  dismounted: boolean;
  crew: Unit[];
  stuckT: number;
  /** Cached road route toward the player (pursuitRoute.ts); null when going straight. */
  route: PursuitPlan | null;
}

export interface Roadblock {
  vehicles: Vehicle[];
  cones: THREE.Mesh[];
  x: number;
  z: number;
}

/** The whole mutable state of one Hat Watch (was closure variables in createWatch). `heat` is exposed on the Watch object. */
export interface WatchState {
  heat: number;
  // Per-unit data, keyed by npc.id. Ids are negative so they never clash with pedestrian ids.
  units: Map<number, Unit>;
  pursuits: Pursuit[];
  roadblock: Roadblock | null;
  roadblockCooldown: number;
  barkCooldown: number;
  riderAnim: ReturnType<typeof gnomeState>;
  nextId: number;
  guardsMade: boolean;
  time: number;
  /** Seconds since any officer or guard was within SEEN_DISTANCE of the player. */
  unseenFor: number;
  /** Heat ceiling set by a quest (null = none). */
  cap: number | null;
  lastLevel: number;
  /** Seconds until the units of the newest level arrive. */
  dispatchT: number;
  /** Player heading estimate (unit vector) and last position. */
  hx: number;
  hz: number;
  lastPx: number;
  lastPz: number;
  hasLast: boolean;
  /** Search centre (last seen point) and whether a unit sees the player right now. */
  searchX: number;
  searchZ: number;
  seenNow: boolean;
}

/** What the Hat Watch modules need from the outside world (fixed for one Watch). */
export interface WatchEnv {
  scene: THREE.Scene;
  fx: Fx;
  vehicles: Vehicle[];
  onToast?: (text: string) => void;
  onShot?: (x: number, z: number) => void;
}

/** Road nodes within [minD, maxD] of (x, z) that sit at height y (within 3 m): the level a pursuit or roadblock uses. */
export function levelNodes(nodes: RoadNode[], x: number, z: number, y: number, minD: number, maxD: number): RoadNode[] {
  return nodes.filter((n) => {
    const d = Math.hypot(n.x - x, n.z - z);
    return d >= minD && d <= maxD && Math.abs(nodeY(n) - y) < 3;
  });
}
/** False when the 2D segment a-b crosses any box at least 1.6 m tall (slab test on the AABB; shape ignored). */
export function lineOfSight(boxes: Box[], ax: number, az: number, bx: number, bz: number): boolean {
  const sMinX = Math.min(ax, bx), sMaxX = Math.max(ax, bx);
  const sMinZ = Math.min(az, bz), sMaxZ = Math.max(az, bz);
  const dx = bx - ax, dz = bz - az;
  for (const b of boxes) {
    if (b.h < 1.6) continue;
    if (b.maxX < sMinX || b.minX > sMaxX || b.maxZ < sMinZ || b.minZ > sMaxZ) continue;
    let t0 = 0, t1 = 1;
    let hit = true;
    for (let axis = 0; axis < 2 && hit; axis++) {
      const o = axis === 0 ? ax : az, d = axis === 0 ? dx : dz;
      const lo = axis === 0 ? b.minX : b.minZ, hi = axis === 0 ? b.maxX : b.maxZ;
      if (Math.abs(d) < 1e-9) {
        if (o < lo || o > hi) hit = false;
      } else {
        let ta = (lo - o) / d, tb = (hi - o) / d;
        if (ta > tb) { const t = ta; ta = tb; tb = t; }
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
        if (t0 > t1) hit = false;
      }
    }
    if (hit) return false;
  }
  return true;
}
