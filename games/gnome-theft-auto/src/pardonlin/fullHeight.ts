// Colliders for tall hand-placed prefabs (CX1). solidProps.propColliders measures a footprint in the lowest metre of a prefab
// and gives it that metre as its height, which is right for a bench and wrong for a monument: a gnome could jump onto a
// 1 m high "statue". This gives every footprint rectangle that reaches the top of the body band the prefab's full height.
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import { BAND, looksSolid, prefabFootprint, rectColliders, solidRects } from '../solidProps';
import type { Box } from '../types';

/** The colliders of a placement at its final world position, tall things at their full height ([] when not solid-looking). */
export function fullHeightColliders(p: StaticPrefabPlacement): Box[] {
  const s = p.scale ?? 1;
  if (!looksSolid(p.id, s)) return [];
  const fp = prefabFootprint(p.id, s);
  if (!fp) return [];
  const rects = solidRects(fp).map((r) => (r.top >= BAND.high - 1e-6 ? { ...r, top: Math.max(r.top, fp.height) } : r));
  return rectColliders(rects, p.x, p.y ?? 0, p.z, p.yaw ?? 0);
}
