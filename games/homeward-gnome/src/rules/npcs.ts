// Gnome neighbours on their routes. Stub until R17 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { NpcState, Sim, Terrain, WorldState } from '../types';
import type { Bus } from '../events';

export function initNpcs(_world: WorldState): NpcState[] { return []; }
export function stepNpcs(_sim: Sim, _t: Terrain, _dt: number, _bus: Bus): void {}
