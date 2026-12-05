// Placement checks for lines (rope, ladder, rope bridge, zip). Stub until R10 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Vec3 } from '../types';
import type { PlaceQuery, PlaceResult } from './place';

export function validateLine(
  _kind: 'rope' | 'ladder' | 'ropeBridge' | 'zip', a: Vec3, _b: Vec3, _q: PlaceQuery,
): PlaceResult { return { ok: true, reason: '', a }; }
