// Colliders for the Thymes quay pieces (CX1). The automatic prop pass only sees the lowest metre of a wall (its body band),
// so it gave these walls a collider 1 m tall, deep underwater. Here each piece gets its real height: the wall's water face
// stops a swimmer or a boat, its top is the quay's walking level (a walker standing on the quay ignores it and may stand on
// it), and the quay stairs keep their steps (0.28 m each) so a swimmer can climb from the landing up to the street.
// The frame is the prefab's own: u along the wall, v from the water-side face (v = 0) into the bank (v < 0), steps at v > 0.
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import { rectColliders, type FootRect } from '../worldBuild/solidProps';
import type { Box } from '../types';

const WALL_H = 3.2;
const R = (u0: number, u1: number, v0: number, v1: number, top: number): FootRect => ({ u0, u1, v0, v1, top });

/** Footprint rectangles of a quay piece (tops in metres above the piece's base), or null for any other prefab. */
function quayRects(id: string): FootRect[] | null {
  switch (id) {
    case 'pl-quay-wall':
      // Front strip and back strip, so the round fill of a turned wall hugs the water face.
      return [R(-2.1, 2.1, -1.45, 0.05, WALL_H), R(-2.1, 2.1, -2.9, -1.45, WALL_H)];
    case 'pl-quay-wall-low':
      return [R(-2.1, 2.1, -0.8, 0.12, 2.3), R(-2.1, 2.1, -1.55, -0.8, 2.3)];
    case 'pl-quay-stairs': {
      const out: FootRect[] = [R(-2.1, 2.1, -1.45, 0.05, WALL_H), R(-2.1, 2.1, -2.9, -1.45, WALL_H)];
      // Five 0.48 m steps, each 0.28 m lower than the last, then the wet landing (stairSteps in the prefab).
      for (let i = 0; i < 5; i++) out.push(R(-2.1 + 0.48 * i, -2.1 + 0.48 * (i + 1), 0.05, 1.2, WALL_H - 0.28 * (i + 1)));
      out.push(R(0.3, 2.1, 0.05, 1.3, WALL_H - 0.28 * 6));
      return out;
    }
    default: return null;
  }
}

/** The colliders of a quay piece placed at its final world position, or null when `p` is not a quay piece. */
export function quayColliders(p: StaticPrefabPlacement): Box[] | null {
  const rects = quayRects(p.id);
  if (!rects) return null;
  return rectColliders(rects, p.x, p.y ?? 0, p.z, p.yaw ?? 0);
}
