// The campus car park's parked cars (FX14, G5#16): a few civilian rides in CAMPUS.parking's bays and the Dean's car in
// the DEAN bay. world.ts adds them to world.parked. Bays: centres x 1016.5 + 5k (k = 0..6); north row z -186.25 (nose
// north, yaw PI), south row z -173.75 (yaw 0). Gaps are left so the lot is not a wall of cars.
import type { ParkedSpot } from '../types';

const NORTH = -186.25;
const SOUTH = -173.75;
const bayX = (k: number): number => 1016.5 + 5 * k;

/** Parked vehicles in the campus car park (world.ts pushes them into world.parked). */
export const CAMPUS_PARKED: readonly ParkedSpot[] = [
  { x: bayX(1), z: NORTH, yaw: Math.PI, kind: 'golf-cart' },   // north row, second bay
  { x: bayX(4), z: NORTH, yaw: Math.PI, kind: 'ride-on' },     // north row, the mower someone never moved
  // The Dean's car, in the DEAN bay (the east-most north bay). A Deux-Pots: the most car-like civilian ride here, with
  // two passenger seats. Plenty have seen his car.
  { x: bayX(6), z: NORTH, yaw: Math.PI, kind: 'deux-pots' },
  { x: bayX(0), z: SOUTH, yaw: 0, kind: 'wespa' },            // south row, west-most bay
  { x: bayX(3), z: SOUTH, yaw: 0, kind: 'euro-hatch' },        // south row, middle
];
