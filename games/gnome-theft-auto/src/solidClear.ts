// Spots kept clear of automatic prop colliders (CX1, solidProps.ts endPropSolids): a stage mark, a cutscene walk, a
// quest spot that a solid-looking prop would otherwise block. A collider from endPropSolids that would overlap one is
// not added, so the prop there stays walk-through; the coverage test allows it with the reason given here.
// Prefer moving the prop (in its own builder) over an entry here; quest and cutscene files are not changed for this.

/** A circle (world metres) no automatic collider may overlap, and what needs it. */
export interface KeepClear { x: number; z: number; r: number; why: string }

export const KEEP_CLEAR: readonly KeepClear[] = [
];
