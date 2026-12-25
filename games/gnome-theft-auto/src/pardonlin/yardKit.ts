// Yard kit (R2-FX04, D60): the little toolbox the Left Bank yards and the Old Town courtyards are built with. Pure data
// helpers over a DistrictPlan: walls and fences laid along a line (with gaps and gates), ground patches, props that
// skip themselves when a building stands there. Walls are existing prefabs (euro-ivy-wall tinted bone stone with its
// coping, drystone-wall for the low ones, plank-door for the gate): nothing is built by hand.
import { footprintProblem, footprintsOverlap, type Footprint } from './layout';
import type { GroundPatch, PavingKind } from './groundPlan';
import { buildingFootprint, type DistrictPlan, type PlanProp, type PlanSign } from './plan';

export const PI = Math.PI;
/** Bone-coloured garden stone. */
export const BONE = 0xd9cfb6;

export type Pt = readonly [number, number];
type PropOpts = Partial<Omit<PlanProp, 'id' | 'x' | 'z'>>;

/** yaw of a prop whose local +x runs along (dx, dz): its front (+z) is then on the right of travel. */
export const yawAlong = (dx: number, dz: number): number => Math.atan2(-dz, dx);

/** One opening in a wall: `at` metres from the wall's start, `w` wide, optionally with a gate in it. */
export interface Gap { at: number; w?: number; gate?: 'ajar' | 'arch' | 'open'; /** +1: the door opens to the left of travel. */ swing?: 1 | -1 }

export interface WallOpts { kind?: 'garden' | 'low'; gaps?: readonly Gap[] }

export interface YardKit {
  plan: DistrictPlan;
  /** Props refused so far because a building stands on them (a debugging aid). */
  skipped: string[];
  /** Footprints nothing may be placed on (buildings, reserved ground). */
  avoid: Footprint[];
  clear(x: number, z: number, hw?: number, hd?: number, yaw?: number): boolean;
  prop(id: string, x: number, z: number, o?: PropOpts): void;
  sign(kind: PlanSign['kind'], text: string, x: number, z: number, yaw: number, o?: Partial<PlanSign>): void;
  patch(kind: PavingKind, x0: number, x1: number, z0: number, z1: number, accent?: boolean): void;
  wall(a: Pt, b: Pt, o?: WallOpts): void;
}

export function yardKit(plan: DistrictPlan, reserved: readonly Footprint[] = []): YardKit {
  const avoid: Footprint[] = [...reserved];
  for (const b of plan.buildings) { const f = buildingFootprint(b); if (f) avoid.push(f); }
  const skipped: string[] = [];

  const clear = (x: number, z: number, hw = 0.4, hd = hw, yaw = 0): boolean => {
    const f: Footprint = { x, z, w: hw * 2, d: hd * 2, yaw };
    return !avoid.some((o) => footprintsOverlap(f, o)) && footprintProblem(f, 0.25) === null;
  };

  const kit: YardKit = {
    plan, skipped, avoid, clear,
    prop(id, x, z, o = {}) {
      let hw = 0.4, hd = 0.4;
      if (o.solid) { if ('r' in o.solid) hw = hd = o.solid.r; else { hw = o.solid.w / 2; hd = o.solid.d / 2; } }
      else if (id === 'allotment-bed') { hw = 1.5; hd = 0.7; }
      if (!clear(x, z, hw, hd, o.yaw ?? 0)) { skipped.push(`${id}@${x.toFixed(1)},${z.toFixed(1)}`); return; }
      plan.props.push({ id, x: +x.toFixed(2), z: +z.toFixed(2), ...o });
    },
    sign(kind, text, x, z, yaw, o = {}) {
      plan.signs.push({ kind, text, x: +x.toFixed(2), z: +z.toFixed(2), yaw, ...o });
    },
    patch(kind, x0, x1, z0, z1, accent = false) {
      const g: GroundPatch = { kind, accent, rect: { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 } };
      plan.ground.push(g);
    },
    wall(a, b, o = {}) {
      const kind = o.kind ?? 'garden';
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      const yaw = yawAlong(dx, dz);
      const gaps = [...(o.gaps ?? [])].sort((p, q) => p.at - q.at);
      const at = (s: number): [number, number] => [a[0] + dx * s, a[1] + dz * s];
      // The solid spans between the gaps.
      const spans: [number, number][] = [];
      let s0 = 0;
      for (const g of gaps) { const hw = (g.w ?? 2.2) / 2; spans.push([s0, g.at - hw]); s0 = g.at + hw; }
      spans.push([s0, L]);
      const unit = kind === 'garden' ? 3 : 3.06;
      const want = kind === 'garden' ? 3.6 : 3.06;
      for (const [s, e] of spans) {
        const len = e - s;
        if (len < 0.9) continue;
        const n = Math.max(1, Math.round(len / want));
        const sc = len / (n * unit);
        for (let k = 0; k < n; k++) {
          const [x, z] = at(s + ((k + 0.5) * len) / n);
          if (kind === 'garden') {
            kit.prop('euro-ivy-wall', x, z, { yaw, scale: sc, tint: BONE, solid: { w: 3 * sc, d: 0.4 * sc, h: 1.6 * sc } });
          } else {
            kit.prop('drystone-wall', x, z, { yaw, scale: sc, solid: { w: 3 * sc, d: 0.6 * sc, h: 0.9 * sc } });
          }
        }
      }
      for (const g of gaps) {
        if (!g.gate || g.gate === 'open') continue;
        const w = g.w ?? 2.2;
        if (g.gate === 'arch') {
          const [x, z] = at(g.at);
          kit.prop('euro-rose-arch', x, z, { yaw });
        } else {
          // A plank door hinged at the gap's start, swung ajar (about 66 degrees).
          const swing = g.swing ?? 1;
          const [hx, hz] = at(g.at - w / 2);
          const phi = yaw + swing * 1.15;
          kit.prop('plank-door', hx + 1.03 * Math.cos(phi), hz - 1.03 * Math.sin(phi), { yaw: phi });
        }
      }
    },
  };
  return kit;
}
