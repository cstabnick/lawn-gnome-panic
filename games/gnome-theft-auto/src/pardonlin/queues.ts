// Pardonlin's queues (FX10, G2#5): the town's defining joke, with gnomes in it. Each queue is a baked crowd
// (crowd.ts bakeGnomeCrowd: one draw call) plus its props; a named head of each queue talks (QUEUE_RESIDENTS).
// life.ts creates it and updates it every frame. STUB: filled by FX10 issue A1.
import type * as THREE from 'three';
import type { AmbientGnomeDef } from '../ambientGnomes';

/** The talking heads of the queues (plans.ts pardonlinResidents adds them to the town's residents). */
export const QUEUE_RESIDENTS: readonly AmbientGnomeDef[] = [];

export interface QueueCrowds {
  update(dt: number, px: number, pz: number): void;
}

/** `phase`: the world clock (clock.ts bakeryQueueOpen shows the bakery's morning queue). */
export function createQueueCrowds(_scene: THREE.Scene, _phase: () => number): QueueCrowds {
  return { update() {} };
}
