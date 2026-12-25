// Agent snapshots for the 3D view: scans the kernel agent slots near a point (scene metres) at a low rate.
// Snap x,y are SCENE-LOCAL metres (tile * 2), vx,vy metres per second; the kernel works in tiles.
import type { AgentSnap } from '../game/types';
import type { KernelViews } from '../sim/kernelStream';

const MAX_SNAPS = 600;
const TILE_M = 2;

/** A slot is alive when its kind is non-zero (KIND_DEAD = 0) and it has hp. Fills `out` with the nearest <= 600. */
export function snapAgents(views: KernelViews, activeCount: number, cx: number, cz: number, radiusM: number, out: AgentSnap[]): AgentSnap[] {
  out.length = 0;
  const r2 = radiusM * radiusM;
  const n = Math.min(activeCount, views.agUid.length);
  const dist: number[] = [];
  for (let i = 0; i < n; i++) {
    if (views.agKind[i] === 0 || views.agHp[i] === 0) continue;
    const x = views.agX[i] * TILE_M, y = views.agY[i] * TILE_M;
    const dx = x - cx, dz = y - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 > r2) continue;
    out.push({
      uid: views.agUid[i], kind: views.agKind[i], sub: views.agSubkind[i], folk: views.folk[i],
      x, y, vx: views.agVx[i] * TILE_M, vy: views.agVy[i] * TILE_M,
      hp: views.agHp[i], state: views.agState[i], infection: views.agInfection[i],
      faction: views.agMissionFac[i], ctrl: views.ctrl[i],
    });
    dist.push(d2);
  }
  if (out.length > MAX_SNAPS) {
    const idx = out.map((_, i) => i).sort((a, b) => dist[a] - dist[b]).slice(0, MAX_SNAPS);
    const keep = idx.map((i) => out[i]);
    out.length = 0;
    for (const s of keep) out.push(s);
  }
  return out;
}

/** Runs snapAgents at most `hz` times a second and reuses the result between. */
export function createSnapper(hz = 5): { get(now: number, views: KernelViews, activeCount: number, cx: number, cz: number, radiusM: number): AgentSnap[]; force(): void } {
  const out: AgentSnap[] = [];
  let last = -Infinity;
  return {
    get(now, views, activeCount, cx, cz, radiusM) {
      if (now - last >= 1 / hz) {
        last = now;
        snapAgents(views, activeCount, cx, cz, radiusM, out);
      }
      return out;
    },
    force() { last = -Infinity; },
  };
}
