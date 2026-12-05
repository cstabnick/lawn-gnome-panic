// A procedural animation layer: instead of a keyframe row (a pure function of time), a layer's pose is solved every frame
// from world signals (vehicle speed, lean, a door's state, a point to reach for). The animator plays one in place of a row
// (animator.playLayer), blending in and out with the same BLEND and the same applyPose path, so poses stay comparable.
import { createProceduralLayer as createGenericLayer, type Signals } from '@lawn/procedural';
import type { AnimPart, AnimPose } from '../types';

/** What the world tells a layer this frame. Every field is optional; a layer must cope with none of them. */
export interface ProceduralSignals {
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
}

export interface ProceduralLayer {
  readonly id: string;
  /** The parts the layer drives (the others keep what model.update() gave them). */
  readonly parts: readonly AnimPart[];
  /** The pose for this frame at full weight. With no signals it is the rest pose ({}); the animator does the blending. */
  update(dt: number, signals?: ProceduralSignals | null): AnimPose;
}

export interface ProceduralLayerDef {
  id: string;
  parts: readonly AnimPart[];
  /** Solves the pose; `state` is a per-layer object kept between frames (a spring, a clock). Returns {} for rest. */
  solve(state: Record<string, number>, dt: number, signals: ProceduralSignals): AnimPose;
}

/** Makes a layer from a solver. No signals (null or undefined) returns the rest pose and leaves the state alone. */
export function createProceduralLayer(def: ProceduralLayerDef): ProceduralLayer {
  // The package owns the layer mechanics; GTA's signals keep their typed shape (a `target` object), so they are cast.
  const layer = createGenericLayer<AnimPart>({
    id: def.id,
    parts: def.parts,
    update: (dt, signals, state) => def.solve(state, dt, signals as unknown as ProceduralSignals),
  });
  return {
    id: layer.id,
    parts: layer.parts,
    update: (dt, signals) => layer.update(dt, signals as unknown as Signals | null | undefined) as AnimPose,
  };
}
