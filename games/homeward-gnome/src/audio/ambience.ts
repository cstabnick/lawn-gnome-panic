// Ambient beds: rain, wind and the creek, on the amb bus. Stub until S2 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Sim, Terrain } from '../types';

export function createAmbience(sim: Sim, t: Terrain): { update(dt: number): void } {
  return { update() {} };
}
