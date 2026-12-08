// Combat effects: weapon trails, impact bursts, finisher shockwaves, camera shake and hitstop.
import type * as THREE from 'three';
import type { FxKind } from '../combat/types';

export interface CombatFx {
  /** Feed the weapon tip's world position every frame while a trail window is open (from/to colour 0xRRGGBB). */
  trail(x: number, y: number, z: number, color: number): void;
  /** Close the current trail (it fades out). */
  endTrail(): void;
  /** A burst where a blow lands; heavy = bigger, plus shake and hitstop. */
  impact(x: number, y: number, z: number, kind: FxKind, heavy: boolean): void;
  /** A brief red vignette-free shake for the player being hurt (amount 0..1). */
  hurt(amount: number): void;
  /** Advance effects by real dt (seconds). */
  update(dt: number): void;
  /** Camera offset in metres to add after the chase camera update this frame. */
  shake(): { x: number; y: number; z: number };
  /** Multiply the game dt by this (0.05 during hitstop, else 1). */
  timeScale(): number;
  dispose(): void;
}

// STUB (foundation): replaced by the fx issue.
export function createCombatFx(scene: THREE.Scene): CombatFx {
  void scene;
  return {
    trail() {}, endTrail() {}, impact() {}, hurt() {}, update() {},
    shake: () => ({ x: 0, y: 0, z: 0 }), timeScale: () => 1, dispose() {},
  };
}
