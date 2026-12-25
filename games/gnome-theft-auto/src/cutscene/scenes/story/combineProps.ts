import type { ScriptProp } from '../../script';
import { up } from './kit';

/** The boss runner draws grand-combine-boss at scale 5: about 12.4 m across the intake. */
export const COMBINE_SIZE = 12.4;
/** Height of the rear hull's top at scale 5 (hull 3.6 + 2.2), where the shield grates sit and the deck opens. */
export const HULL_TOP = 5.8;

/** The Combine (nose +z, rolling south) with its centre at z; hidden until a scene spawns it. */
export function combineProp(z: number, hidden = false): ScriptProp {
  return { id: 'combine', prefab: 'grand-combine-boss', at: [0, z], yaw: 0, size: COMBINE_SIZE, by: 'w', hidden };
}

/** The open deck: two beige deck segments on the rear hull, behind the bridge (the hull runs z-6.3 .. z+3.9). */
export function deckProps(z: number, hidden = false): ScriptProp[] {
  return [-1.9, 1.9].map((x, i) => ({
    id: `deck-${i}`, prefab: 'combine-test-deck', at: up(x, z - 3.6, HULL_TOP), yaw: 0, size: 3.6, by: 'w' as const, hidden,
  }));
}
