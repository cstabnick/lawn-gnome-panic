// Downtown vending machines: the build step that places them (the placement is turftonLandmarks' scatterVendingMachines).
// Split out of world.ts (epic 6).
import type * as THREE from 'three';
import type { Box, VendingSpot } from '../types';
import { scatterVendingMachines } from './turftonLandmarks';

export function placeVendingMachines(scene: THREE.Scene, boxes: Box[]): VendingSpot[] {
  return scatterVendingMachines(scene, boxes);
}
