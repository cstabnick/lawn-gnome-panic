import type * as THREE from 'three';
import type { GnomeModel } from '@lawn/gnome';
import type { Bus } from '../events';
import type { Settings } from '../settings';
import type { Sim, Terrain } from '../types';
import type { CarryWalk } from '../walk/layer';

export type Quality = 0 | 1 | 2;
export interface ViewCtx {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer;
  terrain: Terrain; sim: Sim; bus: Bus; quality: Quality; settings: Settings;
}
export interface ViewSystem { update(dt: number): void }
export interface CarrierView extends ViewSystem {
  root: THREE.Object3D;                  // the gnome model's object
  model: GnomeModel;
  hod: THREE.Object3D | null;            // the carrier-hod prefab root (named pivots slot-low, slot-mid, slot-high, hook-l, hook-r)
  hands: THREE.Object3D;                 // an empty between the hands for the front carry
  walk: CarryWalk;
}
/** Camera orbit input: input.ts adds to it, camera.ts consumes and zeroes it every frame. */
export interface CameraInput { dx: number; dy: number; zoom: number }
export interface CameraRig extends ViewSystem { yaw(): number }
