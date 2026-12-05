export type { Vec3, Pose, Signals } from './types';
export { stepSpring, newSpring, type SpringState, type SpringOpts } from './spring';
export { seatLean, newSeatLean, type SeatLeanState, type SeatLeanConfig } from './seat';
export { blendPose, applyBlend, lerp } from './blend';
export { createProceduralLayer, type ProceduralLayer, type ProceduralSpec } from './layer';
