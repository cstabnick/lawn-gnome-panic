// Generic shapes. A part is any string the game's rig knows; a pose is a rotation triple per part plus an optional lift.
export type Vec3 = [number, number, number];
export type Pose<Part extends string = string> = Partial<Record<Part, Vec3>> & { lift?: number };
/** What the world tells a layer this frame: named numbers and number arrays (a point is [x, y, z]). */
export type Signals = Record<string, number | number[]>;
