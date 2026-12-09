// Wayfinder HUD (world revamp): names the wild area or settlement the player is in, with a banner on entering a
// new one, and a small line with the nearest settlement's distance and bearing. STUB from the foundation.
import type { MacroWorld } from '../world/types';

export interface Wayfinder {
  /** Call a few times a second. wx, wy: the player's WORLD tile position (floats). */
  update(wx: number, wy: number): void;
  /** Distinct wild areas entered this session (for the explorer achievement). */
  visited(): number;
  dispose(): void;
}

export function createWayfinder(parent: HTMLElement, world: MacroWorld, seed: number): Wayfinder {
  void parent; void world; void seed;
  return { update() {}, visited: () => 0, dispose() {} };
}
