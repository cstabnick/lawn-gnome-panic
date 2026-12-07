// Spawning the player: fresh, taking over a living gnome, or at a held Kiln. E1 stub; E6.4 fills it.
// The roadmap gave only `takeOver`'s signature; the other two are provisional and E6.4 may change them.
import type { KernelViews } from '../sim/kernelStream';

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Fresh gnome at a tile of the window; returns the new agent's uid. */
export function spawnFresh(views: KernelViews, tileX: number, tileY: number, difficulty: Difficulty): number {
  void views; void tileX; void tileY; void difficulty;
  throw new Error('spawnFresh: not implemented (E6.4)');
}

export function takeOver(views: KernelViews, uid: number): void {
  void views; void uid;
  throw new Error('takeOver: not implemented (E6.4)');
}

/** Spawn at a Kiln the player's faction holds; returns the new agent's uid. */
export function spawnAtKiln(views: KernelViews, faction: number, difficulty: Difficulty): number {
  void views; void faction; void difficulty;
  throw new Error('spawnAtKiln: not implemented (E6.4)');
}
