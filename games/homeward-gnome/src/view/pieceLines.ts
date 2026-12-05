// Line pieces (rope, ropeBridge, zip): the cable meshes and their sway in the wind. Stub until V7 (docs/roadmaps/homeward-gnome/E1-areas.md).
import * as THREE from 'three';
import type { Piece, Terrain } from '../types';

export function buildLinePiece(p: Piece, t: Terrain, windRoll: number): THREE.Object3D {
  return new THREE.Group();
}

export function updateLinePiece(obj: THREE.Object3D, p: Piece, windRoll: number, dt: number): void {}
