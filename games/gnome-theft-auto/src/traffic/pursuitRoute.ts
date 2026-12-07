// Where a Hat Watch pursuit aims: along the road graph while far from its target, straight at it (led a little) when close.
// Pure (no three.js, no DOM). The plan it is handed is updated in place when it is only advanced, replaced when re-planned.
import { planRoute } from './errands';
import { nearestRoadNode } from '../highways/roads';
import type { RoadNode } from '../types';

export const PURSUIT_ROUTE = {
  /** Beyond this straight-line distance to the target (m) a pursuit follows the road graph. Inside it, it goes straight for the target. */
  roadFrom: 35,
  /** The pursuit's and the target's nearest road node must each be within this (m), else it goes straight. */
  nodeReach: 25,
  /** Re-plan the route at most this often (s), or at once when the target's nearest node changes. */
  replanS: 0.75,
  /** Aim this far (m) along the route ahead of the car (pure-pursuit look-ahead), at least to the next node. */
  lookAhead: 12,
  /** When going straight, lead a moving target by its velocity x this many seconds (capped at half the distance). */
  leadS: 0.6,
} as const;

export interface PursuitPlan { path: number[]; goal: number; t: number }

interface Aim { ax: number; az: number; plan: PursuitPlan | null; onRoad: boolean }

/** Node by id: ids equal indices in the world graph; falls back to a scan for hand-made graphs. */
function nodeById(nodes: readonly RoadNode[], id: number): RoadNode | undefined {
  const n = nodes[id];
  if (n && n.id === id) return n;
  return nodes.find((m) => m.id === id);
}

/**
 * The point a pursuit at (x, z, y) should drive at to reach a target at (tx, tz, ty) moving at (tvx, tvz) m/s.
 * Far and both near roads: a point lookAhead metres along the road route (planRoute from the car's nearest node to the
 * target's), skipping nodes already passed. Otherwise: the target, led by its velocity. `plan` is the cached plan (or
 * null); the function returns the plan to keep.
 */
export function pursuitAim(
  nodes: readonly RoadNode[], plan: PursuitPlan | null, dt: number,
  x: number, z: number, y: number, tx: number, tz: number, ty: number, tvx: number, tvz: number,
): Aim {
  const dist = Math.hypot(tx - x, tz - z);
  const straight = (): Aim => {
    let lx = tvx * PURSUIT_ROUTE.leadS;
    let lz = tvz * PURSUIT_ROUTE.leadS;
    const cap = dist * 0.5;
    const ll = Math.hypot(lx, lz);
    if (ll > cap && ll > 0) { lx *= cap / ll; lz *= cap / ll; }
    return { ax: tx + lx, az: tz + lz, plan: null, onRoad: false };
  };
  if (dist <= PURSUIT_ROUTE.roadFrom || nodes.length === 0) return straight();

  const goalNode = nearestRoadNode(nodes, tx, tz, ty);
  if (!goalNode || Math.hypot(goalNode.x - tx, goalNode.z - tz) > PURSUIT_ROUTE.nodeReach) return straight();
  const fromNode = nearestRoadNode(nodes, x, z, y);
  if (!fromNode || Math.hypot(fromNode.x - x, fromNode.z - z) > PURSUIT_ROUTE.nodeReach) return straight();

  let p = plan;
  if (p) p.t += dt;
  if (!p || p.goal !== goalNode.id || p.t >= PURSUIT_ROUTE.replanS || p.path.length === 0) {
    const route = planRoute(nodes, fromNode.id, goalNode.id);
    if (!route || route.length === 0) return straight();
    p = { path: route, goal: goalNode.id, t: 0 };
  }

  // Drop the nodes the car is already past.
  const path = p.path;
  while (path.length > 1) {
    const cur = nodeById(nodes, path[0]);
    const next = nodeById(nodes, path[1]);
    if (!cur || !next) break;
    const dCur = Math.hypot(cur.x - x, cur.z - z);
    if (dCur < 6 || Math.hypot(next.x - x, next.z - z) < dCur) path.shift();
    else break;
  }

  // Walk the polyline from the car for lookAhead metres (at least to the first remaining node), stopping at the last node.
  let px = x;
  let pz = z;
  let left = PURSUIT_ROUTE.lookAhead;
  let ax = x;
  let az = z;
  for (let i = 0; i < path.length; i++) {
    const n = nodeById(nodes, path[i]);
    if (!n) break;
    const seg = Math.hypot(n.x - px, n.z - pz);
    if (i > 0 && seg >= left) {
      const f = left / seg;
      return { ax: px + (n.x - px) * f, az: pz + (n.z - pz) * f, plan: p, onRoad: true };
    }
    left -= seg;
    px = n.x; pz = n.z; ax = n.x; az = n.z;
    if (left <= 0) break;
  }
  return { ax, az, plan: p, onRoad: true };
}
