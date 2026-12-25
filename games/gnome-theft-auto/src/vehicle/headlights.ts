// Headlights and doors (moved verbatim from vehicles.ts).
import * as THREE from 'three';
import { MOUNT } from '../config';
import { pivotsById } from './vehicleDamage';
import type { Vehicle } from '../types';

const HEADLIGHT_BULB_GEO = new THREE.SphereGeometry(0.11, 6, 4);
const HEADLIGHT_BULB_MAT = new THREE.MeshBasicMaterial({ color: 0xfff3b8 });
const HEADLIGHT_BEAM_GEO = new THREE.ConeGeometry(0.9, 5.5, 10, 1, true);
const HEADLIGHT_BEAM_MAT = new THREE.MeshBasicMaterial({
  color: 0xfff1b0,
  transparent: true,
  opacity: 0.14,
  depthWrite: false,
  side: THREE.DoubleSide,
});

export function buildHeadlights(radius: number): THREE.Group {
  const g = new THREE.Group();
  const fz = Math.max(0.65, radius * 0.65);
  for (const sx of [-0.32, 0.32]) {
    const bulb = new THREE.Mesh(HEADLIGHT_BULB_GEO, HEADLIGHT_BULB_MAT);
    bulb.position.set(sx, 0.52, fz);
    g.add(bulb);
    const beam = new THREE.Mesh(HEADLIGHT_BEAM_GEO, HEADLIGHT_BEAM_MAT);
    beam.rotation.x = -Math.PI / 2 + 0.08;
    beam.position.set(sx, 0.56, fz + 2.75);
    g.add(beam);
  }
  g.visible = false;
  return g;
}

/** Night factors over which headlights come on, one vehicle at a time (L02): each vehicle's own threshold is in here. */
export const HEADLIGHT_DUSK: readonly [number, number] = [0.3, 0.6];

/** The night factor at which vehicle `id` switches its lamps on: a fixed hash of the id spread over HEADLIGHT_DUSK. Pure. */
export function headlightThreshold(id: number): number {
  const h = Math.sin(id * 12.9898 + 78.233) * 43758.5453;
  return HEADLIGHT_DUSK[0] + (HEADLIGHT_DUSK[1] - HEADLIGHT_DUSK[0]) * (h - Math.floor(h));
}

/**
 * Headlights by the night factor (0 day .. 1 night): each vehicle switches on at its own threshold (headlightThreshold),
 * so lamps come on one by one over dusk instead of all at once. Pass 1 to light every lamp, 0 for none. `forceOn` is one
 * vehicle shown lit regardless (the Pay 'n' Glaze showroom's beam preview).
 */
export function setVehicleHeadlights(vehicles: Vehicle[], night: number, forceOn: Vehicle | null = null): void {
  for (const v of vehicles) {
    if (v.headlights) v.headlights.visible = (night >= headlightThreshold(v.id) || v === forceOn) && !v.exploded;
  }
}

/** Swings a closed vehicle's door (its named pivot) open, 0 shut .. 1 open. Left doors swing one way, right doors the other. */
export function setDoorOpen(v: Vehicle, pivot: string, open: number): void {
  const hinge = pivotsById.get(v.id)?.doors[pivot];
  if (!hinge) return;
  const side = pivot.endsWith('left') ? -1 : 1;
  hinge.rotation.y = side * Math.max(0, Math.min(1, open)) * MOUNT.doorAngle;
}
