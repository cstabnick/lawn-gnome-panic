// A procedural animation layer: instead of a keyframe row (a pure function of time), a layer's pose is solved every frame
// from world signals (vehicle speed, lean, a door's state, a point to reach for). The animator plays one in place of a row
// (animator.playLayer), blending in and out with the same BLEND and the same applyPose path, so poses stay comparable.
// The layer mechanics and the signal type live in @lawn/procedural; this file is the one seam where GTA's world objects
// become the package's plain numbers (toSignals).
import { createProceduralLayer as createGenericLayer, type ProceduralLayer as GenericLayer, type Signals } from '@lawn/procedural';
import type { AnimPart, AnimPose } from '../types';

/** What the game's own code (mount sequence, player) knows about the world, as game objects. Every field is optional. */
export interface WorldSignals {
  /** Signed forward speed of the vehicle, m/s. */
  speed?: number;
  /** Forward pitch of the body from vehicle motion, radians (+ = forward). Fed by the seat-weight spring. */
  lean?: number;
  /** A door's state, 0 shut .. 1 open. */
  door?: number;
  /** A point to reach for, relative to the gnome's feet in the gnome's own frame: x = its left, y = up, z = forward. */
  target?: { x: number; y: number; z: number };
  /** 0..1 how far the arms reach out (the mount sequence's `reach`). */
  reach?: number;
  /** 0..1 how far the body is lifted and tucked through a climb (the mount sequence's `climb`). */
  climb?: number;
  /** In the seat. */
  seated?: boolean;
  /** 0..1 how low the body is held (W5-5): 0 upright, about 0.45 a crouch, 1 on hands and knees. The layer eases it, so a posture change reads as a sit-up or a drop. */
  crawl?: number;
  /** How fast the body moves along the surface (m/s): the crawl's hands and knees keep pace with it. */
  crawlSpeed?: number;
  /** The limb-by-limb climb (climb.ts): where the hands and feet go, in the gnome's own frame measured from the model's origin (its feet when standing). */
  limbs?: {
    hand: { x: number; y: number; z: number };
    hand2: { x: number; y: number; z: number };
    lead: { x: number; y: number; z: number };
    trail: { x: number; y: number; z: number };
    /** 0..1: how far each hand has reached its grip. */
    handW: number;
    hand2W: number;
    /** 1 when the left leg and arm lead, -1 when the right ones do. */
    side: 1 | -1;
  };
}

/** The seam: game objects in, the package's `Signals` (numbers and number arrays) out. Absent fields stay absent. */
export function toSignals(w: WorldSignals): Signals {
  const s: Signals = {};
  if (w.speed !== undefined) s.speed = w.speed;
  if (w.lean !== undefined) s.lean = w.lean;
  if (w.door !== undefined) s.door = w.door;
  if (w.target) s.target = [w.target.x, w.target.y, w.target.z];
  if (w.reach !== undefined) s.reach = w.reach;
  if (w.climb !== undefined) s.climb = w.climb;
  if (w.seated !== undefined) s.seated = w.seated ? 1 : 0;
  if (w.crawl !== undefined) s.crawl = w.crawl;
  if (w.crawlSpeed !== undefined) s.crawlSpeed = w.crawlSpeed;
  if (w.limbs) {
    const l = w.limbs;
    s.hand = [l.hand.x, l.hand.y, l.hand.z];
    s.hand2 = [l.hand2.x, l.hand2.y, l.hand2.z];
    s.lead = [l.lead.x, l.lead.y, l.lead.z];
    s.trail = [l.trail.x, l.trail.y, l.trail.z];
    s.handW = l.handW;
    s.hand2W = l.hand2W;
    s.side = l.side;
  }
  return s;
}

/** A layer over GTA's parts and pose type. It takes the package's signals. */
export type ProceduralLayer = GenericLayer<AnimPart>;

export interface ProceduralLayerDef {
  id: string;
  parts: readonly AnimPart[];
  /** Solves the pose; `state` is a per-layer object kept between frames (a spring, a clock). Returns {} for rest. */
  solve(state: Record<string, number>, dt: number, signals: Signals): AnimPose;
}

/** Makes a layer from a solver. No signals (null or undefined) returns the rest pose and leaves the state alone. */
export function createProceduralLayer(def: ProceduralLayerDef): ProceduralLayer {
  return createGenericLayer<AnimPart>({
    id: def.id,
    parts: def.parts,
    update: (dt, signals, state) => def.solve(state, dt, signals),
  });
}
