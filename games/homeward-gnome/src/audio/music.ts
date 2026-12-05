// Background music per time of day, on the music bus. Stub until S3 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Sim, Terrain } from '../types';

export function createMusic(sim: Sim, t: Terrain): { update(dt: number): void } {
  return { update() {} };
}
