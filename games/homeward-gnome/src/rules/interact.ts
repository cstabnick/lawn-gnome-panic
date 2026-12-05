// Prompts and the interact and set-down actions. Stub until R16 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Prompt, Sim, Terrain } from '../types';
import type { Bus } from '../events';

export function promptFor(_sim: Sim, _t: Terrain): Prompt | null { return null; }
export function doInteract(_sim: Sim, _t: Terrain, _bus: Bus): void {}
export function doSetDown(_sim: Sim, _t: Terrain, _bus: Bus): void {}
