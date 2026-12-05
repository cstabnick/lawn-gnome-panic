// Fixed pieces (waypost, plank, plankBridge, stones, ladder, path, shelter): meshes and wear. Stub until V6 (docs/roadmaps/homeward-gnome/E1-areas.md).
import * as THREE from 'three';
import type { Piece, Terrain } from '../types';

export function buildFixedPiece(p: Piece, t: Terrain): THREE.Object3D {
  return new THREE.Group();
}

export function setFixedWear(obj: THREE.Object3D, p: Piece): void {}
