// Social: pure lock-on target choice (no three.js, no DOM).
import { SOCIAL } from './types';

export interface LockCandidate { id: number; x: number; z: number }

export interface LockView {
  /** The player's feet. */
  x: number; z: number;
  /** Unit direction on the ground plane: the camera's aim while aiming, the player's facing otherwise. */
  dirX: number; dirZ: number;
  /** Aiming down sights (aim blend > 0.5): the long, narrow cone. */
  aiming: boolean;
}

interface Measured { d: number; angle: number }

/** Distance and absolute angle (rad, 0..pi) between the view direction and the direction to the candidate. */
function measure(c: LockCandidate, view: LockView): Measured {
  const dx = c.x - view.x;
  const dz = c.z - view.z;
  const d = Math.hypot(dx, dz);
  const cross = view.dirX * dz - view.dirZ * dx;
  const dot = view.dirX * dx + view.dirZ * dz;
  return { d, angle: Math.abs(Math.atan2(cross, dot)) };
}

/** The id of the townsgnome to lock onto, or null. `current` (the id locked last frame) is kept while it stays in the wider sticky cone. */
export function pickLockTarget(cands: readonly LockCandidate[], view: LockView, current: number | null): number | null {
  const range = view.aiming ? SOCIAL.lockRangeAim : SOCIAL.lockRangeNear;
  const cone = view.aiming ? SOCIAL.lockConeAim : SOCIAL.lockConeNear;

  if (current !== null) {
    const kept = cands.find((c) => c.id === current);
    if (kept) {
      const m = measure(kept, view);
      if (m.d <= range * SOCIAL.stickRange && m.angle <= cone * SOCIAL.stickCone) return current;
    }
  }

  let best: number | null = null;
  let bestAngle = Infinity;
  let bestDist = Infinity;
  for (const c of cands) {
    const m = measure(c, view);
    if (m.d > range || m.angle > cone || m.d <= 0.2) continue;
    const better = view.aiming
      ? m.angle < bestAngle || (m.angle === bestAngle && m.d < bestDist)
      : m.d < bestDist;
    if (best === null || better) {
      best = c.id;
      bestAngle = m.angle;
      bestDist = m.d;
    }
  }
  return best;
}
