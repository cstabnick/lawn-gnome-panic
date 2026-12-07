// Agents as gnomes, goblins, Hatless and animals (crowd LOD beyond 60 m). E1 stub; E4.4 fills it.
import type * as THREE from 'three';
import type { AgentSnap } from '../game/types';

export function createAgentsView(scene: THREE.Scene): {
  update(snaps: AgentSnap[], dt: number, camera: THREE.Camera): void;
  dispose(): void;
} {
  void scene;
  return { update() {}, dispose() {} };
}
