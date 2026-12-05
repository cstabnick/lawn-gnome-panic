// Sound effects: footsteps, falls, deliveries and builds on the sfx bus. Stub until S1 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Bus } from '../events';
import type { Sim } from '../types';

export function createSfx(bus: Bus, sim: Sim): { update(dt: number): void } {
  return { update() {} };
}
