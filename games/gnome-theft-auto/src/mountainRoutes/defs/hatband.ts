// The Hatband (E33): a narrow gravel shelf cut round the Bobble's steep upper cone, for bikes and buggies only. It
// leaves the Brim Gap Road at Brim Gap, climbs onto the cone and runs round its west and north faces with a sheer drop
// on the outside (no rails: marker posts only) to the World's Edge lookout over the north fence, then on round the
// east face back towards the gap. Not in the road graph; bollard gates keep cars out. Data only.
// Traced on the real land (E33 G1), re-fitted to the smoothed terrain (W3-1b): it leaves the road on the north edge of the last climb to the gap, rides the cone's
// west and north faces on a shelf 4 m wide with a 4 m+ drop outside most of the way, and drops down the east face to the
// start of the east descent. `lift` eases the shelf up or down where the land is steeper than a track may climb.
import type { RouteDef, RouteSpot } from '../types';

export const HATBAND: RouteDef = {
  id: 'hatband',
  name: 'the Hatband',
  blurb: 'Gravel shelf round the Bobble, bikes and buggies only. Mind the drop.',
  kind: 'track',
  closed: false,
  width: 4,
  shoulder: 0.8,
  fade: 6,
  barrierOffset: 2.6,
  surface: 'gravel',
  relief: 'ribbon',
  maxGrade: 0.145,
  smooth: 8,
  gates: 2,
  startOffset: 10,
  finishPad: 10,
  jumps: [],
  control: [
    { x: 633.2, z: -1577.1, lift: -2 }, { x: 635.6, z: -1605.2, lift: -2 }, { x: 600.5, z: -1640.1, lift: -1.8 }, { x: 594.7, z: -1670.5, lift: -1.8 },
    { x: 587, z: -1720.7, lift: 4.2 }, { x: 605, z: -1752.4, lift: 4.1 }, { x: 636.7, z: -1751.2, lift: 4 }, { x: 651.5, z: -1765.4, lift: 4 },
    { x: 689.5, z: -1767.6, lift: 4.1 }, { x: 718.4, z: -1767.5, lift: -0.1 }, { x: 748.2, z: -1762.3 }, { x: 766, z: -1733.7, lift: -0.1 },
    { x: 791.4, z: -1711.1 }, { x: 791.2, z: -1692.3 }, { x: 787.9, z: -1668.9 }, { x: 777.6, z: -1644.9, lift: -1.1 },
    { x: 755.4, z: -1608.9, lift: -2.8 }, { x: 764.8, z: -1586.6, lift: 1.4 },
  ],
};

/**
 * Named spots (x, z, the way the thing there faces; yaw 0 = +z, south): the bollard gates where the track leaves the road
 * at the gap (west) and rejoins it on the east descent (east), both facing the way you ride; the World's Edge lookout
 * facing north over the fence; a passing place on the west face; and the scree where a rockfall has come down onto the
 * outer verge of the north face (it faces down the slope).
 */
export const HATBAND_SPOTS: Readonly<Record<string, RouteSpot>> = {
  gateWest: { x: 635.8, z: -1588.8, yaw: 2.98 },
  gateEast: { x: 758.7, z: -1596.9, yaw: 0.45 },
  worldsEdge: { x: 704, z: -1769.5, yaw: 3.14 },
  passingPlace: { x: 622.3, z: -1744.9, yaw: 2.29 },
  scree: { x: 658.4, z: -1770.5, yaw: -2.97 },
};
