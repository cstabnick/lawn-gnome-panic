// Plays one row of the animation table on one gnome model: blends in and out over BLEND seconds against whatever
// model.update() (or a gun pose) gave the parts, holds a hand prop while it plays, and puts everything back when done.
// Call apply() every frame AFTER model.update(...) and after any other arm pose.
import * as THREE from 'three';
import { buildGear, type GnomeModel } from '@lawn/gnome';
import { applyBlend, type Pose } from '@lawn/procedural';
import { animById } from './index';
import { clampArmZ } from './armClear';
import type { AnimDef, AnimPart, AnimPose } from './types';
import { toSignals, type ProceduralLayer, type WorldSignals } from './procedural/layer';

/** Seconds to blend an animation in, and out again. */
export const BLEND = 0.2;

export interface PlayOptions {
  /** Start this many seconds in (stagger loops so a crowd is not in step). */
  offset?: number;
  /** Time scale, default 1. */
  speed?: number;
  /** Loop even a non-loop row (true) or play a loop row once (false). Default: the row's own `loop`. */
  loop?: boolean;
  /** Called once when the animation has fully blended out (finished or stopped), not when replaced or cancelled. */
  onEnd?: () => void;
}

export interface Animator {
  /** The row playing (or blending out), or null. */
  readonly current: AnimDef | null;
  /** Seconds since play(). */
  readonly time: number;
  /** Blend weight 0..1. */
  readonly weight: number;
  /** Playing or blending out. */
  readonly active: boolean;
  /** Start a row by id (replaces any playing one, keeping its blend weight). False for an unknown id. */
  play(id: string, opts?: PlayOptions): boolean;
  /**
   * Play a procedural layer in place of a row (replaces any playing row or layer): blends in over BLEND, solves its pose
   * from `signals()` every apply(), and runs until stop() (then blends out). `signals` returning null poses the rest pose.
   */
  playLayer(layer: ProceduralLayer, signals: () => WorldSignals | null, opts?: { onEnd?: () => void }): void;
  /** The layer playing (or blending out), or null. */
  readonly layer: ProceduralLayer | null;
  /** Blend out over BLEND seconds, then end. */
  stop(): void;
  /** End now: parts and prop back to rest at once (no onEnd). Pass the model it was playing on. */
  cancel(model: GnomeModel): void;
  /** Advance by dt and pose the model. Call after model.update(...). */
  apply(model: GnomeModel, dt: number): void;
}

const ZERO: readonly [number, number, number] = [0, 0, 0];

function limb(model: GnomeModel, part: AnimPart): THREE.Object3D | undefined {
  switch (part) {
    case 'armL': return model.arms?.left;
    case 'armR': return model.arms?.right;
    case 'legL': return model.legs?.left;
    case 'legR': return model.legs?.right;
    case 'body': return model.rig ?? undefined;
  }
}

/**
 * Pose `model` with `pose` at weight w for the listed parts. Limbs blend rotation.x from what update() gave them
 * and y/z from 0; the body blends from upright. lift adds to the rig height. `additive` (onMove rows): limb x is
 * ADDED to what update() gave (the walk swing stays). Exported for tests and the cutscene.
 */
export function applyPose(model: GnomeModel, parts: readonly AnimPart[], pose: AnimPose, w: number, additive = false): void {
  // The blend is the package's (applyBlend): from what the model has now (a limb keeps its x, the rest starts at 0) to the
  // target pose, at weight w. Only the arm clamp and the three.js writes are GTA's.
  const from: Pose<AnimPart> = {};
  const to: Pose<AnimPart> = {};
  const live: AnimPart[] = [];
  for (const part of parts) {
    const o = limb(model, part);
    if (!o) continue;
    live.push(part);
    const r = pose[part] ?? ZERO;
    const x0 = part === 'body' ? 0 : o.rotation.x;
    from[part] = [x0, 0, 0];
    to[part] = [additive && part !== 'body' ? x0 + r[0] : r[0], r[1], r[2]];
  }
  if (pose.lift) to.lift = pose.lift;
  const out = applyBlend(w, to, from);
  for (const part of live) {
    const o = limb(model, part)!;
    const [rx, ry, rz0] = out[part]!;
    // An arm tucked in (hands on chest, crossed arms) rests against the torso rather than going through it.
    const rz = part === 'armL' || part === 'armR' ? clampArmZ(part === 'armL', rx, ry, rz0) : rz0;
    o.rotation.set(rx, ry, rz);
  }
  if (out.lift && model.rig) model.rig.position.y += out.lift;
}

/** Put the listed parts back to rest (arms and legs hang, body upright). update() restores rotation.x next frame. */
export function resetParts(model: GnomeModel, parts: readonly AnimPart[]): void {
  for (const part of parts) {
    const o = limb(model, part);
    if (!o) continue;
    o.rotation.set(part === 'body' ? 0 : o.rotation.x, 0, 0);
  }
}

export function createAnimator(): Animator {
  let def: AnimDef | null = null;
  let t = 0;
  let w = 0;
  let speed = 1;
  let loop = false;
  let stopping = false;
  let onEnd: (() => void) | undefined;
  let layer: ProceduralLayer | null = null;
  let layerSignals: (() => WorldSignals | null) | null = null;
  /** The prop in the hand, and the model it hangs on. */
  let prop: THREE.Object3D | null = null;
  let propId: string | null = null;
  /** Props built before, by prefab id (one animator = one gnome, so each prop has one parent at a time). */
  const props = new Map<string, THREE.Object3D | null>();

  /** Parts of the clip or layer that play()/playLayer() replaced; apply() resets them once (see queueStale). */
  let stale: AnimPart[] = [];
  /** Remember what is running now, so the next play replaces it cleanly instead of leaving its limbs posed. */
  const queueStale = (): void => {
    const old = layer?.parts ?? def?.parts;
    if (old) stale.push(...old);
  };

  const dropProp = (): void => {
    prop?.removeFromParent();
    prop = null;
    propId = null;
  };
  const holdProp = (model: GnomeModel, id: string | undefined): void => {
    if ((id ?? null) === propId) return;
    dropProp();
    if (!id) return;
    if (!props.has(id)) {
      try {
        props.set(id, buildGear('hand', id));
      } catch {
        props.set(id, null);
      }
    }
    const obj = props.get(id) ?? null;
    if (obj && model.arms) model.arms.right.add(obj);
    prop = obj;
    propId = id;
  };

  const a: Animator = {
    get current() { return def; },
    get layer() { return layer; },
    get time() { return t; },
    get weight() { return w; },
    get active() { return def !== null || layer !== null; },

    play(id, opts = {}) {
      const next = animById(id);
      if (!next) return false;
      queueStale();
      layer = null;
      layerSignals = null;
      def = next;
      t = opts.offset ?? 0;
      speed = opts.speed ?? 1;
      loop = opts.loop ?? next.loop;
      stopping = false;
      onEnd = opts.onEnd;
      return true;
    },

    playLayer(l, signals, opts = {}) {
      queueStale();
      def = null;
      layer = l;
      layerSignals = signals;
      t = 0;
      loop = true;
      stopping = false;
      onEnd = opts.onEnd;
    },

    stop() {
      if (def || layer) stopping = true;
    },

    cancel(model) {
      if (def) resetParts(model, def.parts);
      if (layer) resetParts(model, layer.parts);
      layer = null;
      layerSignals = null;
      dropProp();
      def = null;
      w = 0;
      onEnd = undefined;
    },

    apply(model, dt) {
      // A clip replaced by play()/playLayer() never reached its own reset: put its parts back before the new pose.
      if (stale.length > 0) {
        resetParts(model, stale);
        stale = [];
      }
      if (layer) {
        t += dt;
        w = stopping ? Math.max(0, w - dt / BLEND) : Math.min(1, w + dt / BLEND);
        const world = layerSignals?.() ?? null;
        const solved = layer.update(dt, world && toSignals(world));
        applyPose(model, layer.parts, solved, w); // after the solve: a layer's parts may depend on the frame (the climb adds the legs)
        if (stopping && w <= 0) {
          resetParts(model, layer.parts);
          layer = null;
          layerSignals = null;
          const cb = onEnd;
          onEnd = undefined;
          cb?.();
        }
        return;
      }
      if (!def) return;
      t += dt * speed;
      if (!loop && t >= def.duration) stopping = true;
      w = stopping ? Math.max(0, w - dt / BLEND) : Math.min(1, w + dt / BLEND);
      const tt = loop ? t % def.duration : Math.min(t, def.duration * 0.9999);
      applyPose(model, def.parts, def.pose(tt), w, def.onMove === true);
      holdProp(model, w > 0.3 ? def.prop : undefined);
      if (stopping && w <= 0) {
        resetParts(model, def.parts);
        dropProp();
        def = null;
        const cb = onEnd;
        onEnd = undefined;
        cb?.();
      }
    },
  };
  return a;
}
